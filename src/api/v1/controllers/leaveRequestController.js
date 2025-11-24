const {
  getAllLeaveRequests,
  getPendingLeaveRequests,
  createLeaveRequest,
  getLeaveRequestsByStudentAssistant,
  getLeaveRequestById,
  updateLeaveRequestById,
  getLeaveRequestProofById,
  updateLeaveRequestProof,
} = require("../../../services/leaveRequestService");

const prisma = require("../../../config/prisma");

const { getIO } = require("../../../socket");
const { createNotification } = require("../../../services/notificationService");

//  Student creates leave request
exports.createLeaveRequest = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    const { reviewed_by, reason, start_Date, end_date, leave_type } = req.body;

    if (!reason || !start_Date || !end_date || !leave_type) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: reason, start_Date, end_date, leave_type",
      });
    }

    const validLeaveTypes = [
      "SICK",
      "MATERNITY_LEAVE",
      "FAMILY_RESPONSIBILITY",
      "DAY_OFF",
    ];
    if (!validLeaveTypes.includes(leave_type)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid leave_type. Must be one of: SICK, MATERNITY_LEAVE, FAMILY_RESPONSIBILITY, DAY_OFF",
      });
    }

    const proof_file_content = req.file ? req.file.buffer : null;
    const proof_file_type = req.file ? req.file.mimetype : null;
    const proof_file_name = req.file ? req.file.originalname : null;

    const leaveRequestData = {
      studAssi_id: parseInt(studAssi_id),
      reviewed_by: reviewed_by ? parseInt(reviewed_by) : null,
      reason,
      start_Date,
      end_date,
      leave_type,
      proof_file_content,
      proof_file_type,
      proof_file_name,
    };

    const leaveRequest = await createLeaveRequest(leaveRequestData);

    // Notify Admin
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { administrator: true },
    });

    if (student && student.administrator) {
      const adminUserId = student.administrator.user_id;
      const notification = await createNotification({
        title: "New Leave Request",
        message: `${student.name} requested leave from ${start_Date} to ${end_date}`,
        type: "LEAVE_REQUEST",
        user_id: adminUserId,
      });

      const io = getIO();
      io.to(adminUserId.toString()).emit("newNotification", notification);
    }

    res.status(201).json({
      success: true,
      message: "Leave request created successfully",
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error creating leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating leave request",
    });
  }
};

// Admin updates leave request (approve/decline)
exports.updateLeaveRequest = async (req, res) => {
  try {
    const reviewed_by = req.user.id;
    const { leave_id, isGranted } = req.body;

    if (!leave_id || !isGranted) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: leave_id, isGranted",
      });
    }

    const validStatuses = ["PENDING", "APPROVED", "DECLINED"];
    if (!validStatuses.includes(isGranted)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid isGranted. Must be one of: PENDING, APPROVED, DECLINED",
      });
    }

    const leaveRequest = await updateLeaveRequestById(
      parseInt(leave_id),
      isGranted,
      parseInt(reviewed_by)
    );

    //  Notify Student
    const studentUserId = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: leaveRequest.studAssi_id },
      select: { user: { select: { user_id: true } } },
    });

    if (studentUserId) {
      const notification = await createNotification({
        title: "Leave Request Update",
        message: `Your leave request has been ${isGranted}`,
        type: "LEAVE_REQUEST",
        user_id: studentUserId.user.user_id,
      });

      const io = getIO();
      io.to(studentUserId.user.user_id.toString()).emit(
        "newNotification",
        notification
      );
    }

    res.json({
      success: true,
      message: `The leave request has been ${isGranted}`,
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error updating leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating leave request",
    });
  }
};

exports.getLeaveRequestsByStudentId = async (req, res, next) => {
  try {
    const { studAssi_id } = req.params;

    if (!studAssi_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: studAssi_id",
      });
    }

    const leaveRequests = await getLeaveRequestsByStudentAssistant(studAssi_id);

    res.json({
      success: true,
      message: "Leave requests retrieved successfully",
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getLeaveRequests = async (req, res, next) => {
  try {
    // Get admin's campus to filter leave requests
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: req.user.id },
      select: { campus: true },
    });

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Admin not found",
      });
    }

    // Only show leave requests from student assistants in the same campus
    const leaveRequests = await getAllLeaveRequests(admin.campus);
    res.json({
      success: true,
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getPendingLeaveRequests = async (req, res, next) => {
  try {
    // Get admin's campus to filter leave requests
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: req.user.id },
      select: { campus: true },
    });

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Admin not found",
      });
    }

    // Only show pending leave requests from student assistants in the same campus
    const leaveRequests = await getPendingLeaveRequests(admin.campus);
    res.json({
      success: true,
      message: `Retrieved ${leaveRequests.length} pending leave request(s)`,
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching pending leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching pending leave requests",
    });
  }
};

exports.getMyLeaveRequests = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;

    const leaveRequests = await getLeaveRequestsByStudentAssistant(studAssi_id);

    res.json({
      success: true,
      message: "Leave requests retrieved successfully",
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getMyLeaveRequestById = async (req, res, next) => {
  try {
    const { leave_id } = req.params;
    const studAssi_id = req.user.id;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    const leaveRequest = await getLeaveRequestById(leave_id, studAssi_id);

    if (!leaveRequest) {
      return res.status(404).json({
        success: false,
        message: "Leave request not found or you don't have access to it",
      });
    }

    res.json({
      success: true,
      message: "Leave request retrieved successfully",
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error fetching leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave request",
    });
  }
};

exports.updateLeaveRequest = async (req, res, next) => {
  try {
    const reviewed_by = req.user.id;
    const { leave_id, isGranted } = req.body;

    if (!leave_id || !isGranted) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: leave_id, isGranted",
      });
    }

    const validStatuses = ["PENDING", "APPROVED", "DECLINED"];
    if (!validStatuses.includes(isGranted)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid isGranted. Must be one of: PENDING, APPROVED, DECLINED",
      });
    }

    const leaveRequest = await updateLeaveRequestById(
      parseInt(leave_id),
      isGranted,
      parseInt(reviewed_by)
    );

    res.json({
      success: true,
      message: `The leave request has been ${isGranted}`,
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error updating leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating leave request",
    });
  }
};

exports.uploadProof = async (req, res, next) => {
  try {
    const { leave_id } = req.params;
    const studAssi_id = req.user.id;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No proof file provided",
      });
    }

    const proof_file_content = req.file.buffer;
    const proof_file_type = req.file.mimetype;
    const proof_file_name = req.file.originalname;

    const leaveRequest = await updateLeaveRequestProof(
      leave_id,
      studAssi_id,
      proof_file_content,
      proof_file_type,
      proof_file_name
    );

    res.json({
      success: true,
      message: `Proof file "${proof_file_name}" uploaded successfully`,
      data: {
        ...leaveRequest,
        proof_uploaded: true,
        proof_file_size: req.file.size,
      },
    });
  } catch (error) {
    console.error("Error uploading proof file:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error uploading proof file",
    });
  }
};

exports.deleteMyLeaveRequest = async (req, res) => {
  try {
    const { leave_id } = req.params;
    const studAssi_id = req.user.id;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    const existing = await prisma.leaveRequest.findFirst({
      where: {
        leave_id: parseInt(leave_id),
        studAssi_id: parseInt(studAssi_id),
      },
      select: {
        leave_id: true,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Leave request not found or you do not have permission to clear it",
      });
    }

    await prisma.leaveRequest.delete({
      where: { leave_id: existing.leave_id },
    });

    return res.json({
      success: true,
      message: "Leave request cleared successfully",
    });
  } catch (error) {
    console.error("Error clearing leave request:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Error clearing leave request",
    });
  }
};

exports.getLeaveRequestProof = async (req, res, next) => {
  try {
    const { leave_id } = req.params;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    const leaveRequest = await getLeaveRequestProofById(leave_id);

    if (!leaveRequest) {
      return res.status(404).json({
        success: false,
        message: "Leave request not found",
      });
    }

    if (!leaveRequest.proof_file_content) {
      return res.status(404).json({
        success: false,
        message: "No proof file available for this leave request",
      });
    }

    const contentType =
      leaveRequest.proof_file_type || "application/octet-stream";
    const defaultFileName = leaveRequest.proof_file_name || `proof_${leave_id}`;
    const requestedFileName =
      req.query && req.query.filename
        ? String(req.query.filename)
        : defaultFileName;
    const disposition =
      req.query && req.query.disposition
        ? String(req.query.disposition).toLowerCase()
        : "attachment";
    const safeDisposition = disposition === "inline" ? "inline" : "attachment";

    const safeFileName = requestedFileName
      .replace(/[\r\n\0]/g, "")
      .replace(/"/g, "");

    res.setHeader("Content-Type", contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `${safeDisposition}; filename="${safeFileName}"`
    );
    res.setHeader("Content-Length", leaveRequest.proof_file_content.length);

    res.send(Buffer.from(leaveRequest.proof_file_content));
  } catch (error) {
    console.error("Error fetching proof file:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching proof file",
    });
  }
};
