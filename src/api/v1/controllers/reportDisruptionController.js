const {
  createDisruption,
  getAllDisruptions,
  getDisruptionsByLocation,
  getStudentReportedClosures,
  getAdminLoggedClosures,
  updateSchedulesForClosure,
  notifyStudentsInLocations,
} = require("../../../services/reportDisruptionService");

const { getIO } = require("../../../socket");
const { createNotification } = require("../../../services/notificationService");
const prisma = require("../../../config/prisma");

// Student reports a disruption (notify admin only)
exports.reportDisruption = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can report disruptions",
      });
    }

    const {
      reason,
      closure_date,
      closure_type,
      loc_id,
      locations,
      location_label,
      location_labels,
    } = req.body;
    if (!reason || !closure_date) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: reason, closure_date",
      });
    }

    const adminRecord = await prisma.administrator.findUnique({
      where: { admin_id: req.user.id },
      select: {
        admin_id: true,
        name: true,
      },
    });

    if (!adminRecord) {
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }
    const adminId = adminRecord.admin_id;

    const adminLocations = await prisma.location.findMany({
      where: { admin_id: adminId },
      select: { location_id: true, name: true },
    });
    const adminLocationIds = new Set(
      adminLocations.map((loc) => loc.location_id)
    );
    const normalizeLabel = (label) =>
      (label || "").toString().trim().toLowerCase();
    const locationIdsFromLabels = (labels) => {
      if (!labels || !labels.length) return [];
      const normalized = labels
        .map(normalizeLabel)
        .filter((label) => label.length > 0);
      if (!normalized.length) return [];
      return adminLocations
        .filter((loc) => normalized.includes(normalizeLabel(loc.name)))
        .map((loc) => loc.location_id);
    };

    const sanitizeIds = (value) => {
      if (value === undefined || value === null) {
        return [];
      }
      const arrayValue = Array.isArray(value) ? value : [value];
      return arrayValue
        .map((item) => Number(item))
        .filter(
          (num) => Number.isInteger(num) && adminLocationIds.has(num)
        );
    };

    let targetLocationIds = sanitizeIds(locations);
    if (!targetLocationIds.length) {
      targetLocationIds = sanitizeIds(loc_id);
    }
    if (!targetLocationIds.length) {
      const labelCandidates = [
        ...(location_label ? [location_label] : []),
        ...(Array.isArray(location_labels) ? location_labels : []),
      ];
      targetLocationIds = locationIdsFromLabels(labelCandidates);
    }
    targetLocationIds = [...new Set(targetLocationIds)];

    if (!targetLocationIds.length) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid location selection. Please select a location that belongs to your campus.",
      });
    }

    const disruption = await createDisruption({
      reason,
      closure_date,
      locations: targetLocationIds,
      closure_type: closure_type || "OTHER",
      reviewed_by: req.user.id,
      reported_by_student_id: null,
    });

    const students = await notifyStudentsInLocations(
      targetLocationIds,
      closure_date,
      reason
    );

    const io = getIO();
    for (const student of students) {
      const notification = await createNotification({
        title: "Library Closure Notice",
        message: `A disruption has been reported for your location on ${new Date(
          closure_date
        ).toLocaleDateString()}: ${reason}`,
        type: "DISRUPTION",
        user_id: student.user.user_id,
      });

      io.to(student.user.user_id.toString()).emit(
        "newNotification",
        notification
      );
    }

    return res.status(201).json({
      success: true,
      message: "Disruption logged successfully and students notified.",
      data: disruption,
    });
  } catch (error) {
    console.error("Error reporting disruption:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error reporting disruption",
    });
  }
};

// Admin approves a student-reported disruption
exports.approveStudentDisruption = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can approve disruptions",
      });
    }

    const { closure_id } = req.params;

    const closure = await prisma.libraryClosure.update({
      where: { closure_id: parseInt(closure_id) },
      data: { reviewed_by: req.user.id, reviewed_at: new Date() },
    });

    await updateSchedulesForClosure(closure.loc_id, closure.closure_date);

    // Get students to notify
    const students = await notifyStudentsInLocations(
      [closure.loc_id],
      closure.closure_date,
      closure.reason
    );

    const io = getIO();
    for (const student of students) {
      const notification = await createNotification({
        title: "Library Closure Notice",
        message: `A disruption has been approved for your location on ${closure.closure_date.toLocaleDateString()}: ${
          closure.reason
        }`,
        type: "DISRUPTION",
        user_id: student.user.user_id,
      });

      io.to(student.user.user_id.toString()).emit(
        "newNotification",
        notification
      );
    }

    res.json({
      success: true,
      message: "Disruption approved and students notified.",
      data: closure,
    });
  } catch (error) {
    console.error("Error approving disruption:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error approving disruption",
    });
  }
};

// Admin logs a disruption directly (notify students immediately)
exports.logAdminDisruption = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can log disruptions",
      });
    }

    const { reason, closure_date, loc_id, closure_type, locations } = req.body;
    if (!reason || !closure_date) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: reason, closure_date",
      });
    }

    const disruption = await createDisruption({
      reason,
      closure_date,
      loc_id,
      closure_type,
      reviewed_by: req.user.id,
      reported_by_student_id: null,
      locations,
    });

    // Notify students
    const locationIds =
      locations || (Array.isArray(loc_id) ? loc_id : [loc_id]);
    const students = await notifyStudentsInLocations(
      locationIds,
      closure_date,
      reason
    );

    const io = getIO();
    for (const student of students) {
      const notification = await createNotification({
        title: "Library Closure Notice",
        message: `A disruption has been logged for your location on ${new Date(
          closure_date
        ).toLocaleDateString()}: ${reason}`,
        type: "DISRUPTION",
        user_id: student.user.user_id,
      });

      io.to(student.user.user_id.toString()).emit(
        "newNotification",
        notification
      );
    }

    res.status(201).json({
      success: true,
      message: "Disruption logged successfully and students notified.",
      data: disruption,
    });
  } catch (error) {
    console.error("Error logging disruption:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error logging disruption",
    });
  }
};

// Fetch disruptions
exports.getAllDisruptions = async (req, res) => {
  try {
    const disruptions = await getAllDisruptions();
    res.json({
      success: true,
      data: disruptions,
      count: disruptions.length,
    });
  } catch (error) {
    console.error("Error fetching disruptions:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching disruptions",
    });
  }
};

exports.getDisruptionsByLocation = async (req, res) => {
  try {
    const { location_id } = req.params;
    const disruptions = await getDisruptionsByLocation(parseInt(location_id));
    res.json({
      success: true,
      data: disruptions,
      count: disruptions.length,
    });
  } catch (error) {
    console.error("Error fetching disruptions:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching disruptions",
    });
  }
};

exports.getStudentReportedClosures = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only administrators can view student-reported closures",
      });
    }

    const closures = await getStudentReportedClosures();
    res.json({
      success: true,
      message: "Student-reported closures retrieved successfully",
      data: closures,
      count: closures.length,
    });
  } catch (error) {
    console.error("Error fetching student-reported closures:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching student-reported closures",
    });
  }
};

exports.getAdminLoggedClosures = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only administrators can view admin-logged closures",
      });
    }

    const closures = await getAdminLoggedClosures();
    res.json({
      success: true,
      message: "Admin-logged closures retrieved successfully",
      data: closures,
      count: closures.length,
    });
  } catch (error) {
    console.error("Error fetching admin-logged closures:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching admin-logged closures",
    });
  }
};
