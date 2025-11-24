const ScheduleService = require("../../../services/scheduleService");
const prisma = require("../../../config/prisma");
const { getIO } = require("../../../socket");
const { createNotification } = require("../../../services/notificationService");

//  Student submits timetable
exports.submitTimetable = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    const { timetable } = req.body;

    if (!Array.isArray(timetable) || timetable.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid or empty timetable data.",
      });
    }

    const result = await ScheduleService.saveTimetable(studAssi_id, timetable);

    // Notify Admin
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { administrator: true },
    });

    if (student && student.administrator) {
      const adminUserId = student.administrator.user_id;
      const notification = await createNotification({
        title: "Timetable Submitted",
        message: `${student.name} has submitted their timetable.`,
        type: "SCHEDULE",
        user_id: adminUserId,
      });

      const io = getIO();
      io.to(adminUserId.toString()).emit("newNotification", notification);
    }

    res.status(201).json({
      success: true,
      message: "Timetable submitted successfully",
      data: result,
    });
  } catch (error) {
    console.error("❌ Error saving timetable:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to save timetable.",
    });
  }
};

// Admin generates schedule
exports.generateSchedule = async (req, res) => {
  try {
    const { location_id } = req.body;
    if (!location_id) {
      return res
        .status(400)
        .json({ success: false, message: "Missing location_id" });
    }

    const assistants = await prisma.studentAssistant.findMany({
      where: { location_id },
    });

    if (!assistants.length) {
      return res.status(404).json({
        success: false,
        message: "No student assistants found for this location.",
      });
    }

    const studentTimetables = await prisma.timetable.findMany({
      where: { studentAssistant: { location_id } },
      include: { studentAssistant: true },
    });

    const assistantsWithTimetable = new Set(
      studentTimetables.map((t) => t.studAssi_id)
    );

    const placeholderEntries = assistants
      .filter((assistant) => !assistantsWithTimetable.has(assistant.stud_Assistance_id))
      .map((assistant) => ({
        timetable_id: `virtual-${assistant.stud_Assistance_id}`,
        studAssi_id: assistant.stud_Assistance_id,
        day: "FULL_WEEK_AVAILABILITY",
        start_time: null,
        end_time: null,
        module: "No timetable submitted - assume full availability",
        studentAssistant: assistant,
      }));

    const compiledTimetables = [...studentTimetables, ...placeholderEntries];

    const scheduleArray = await ScheduleService.generateShiftSchedule(
      compiledTimetables,
      location_id
    );

    // Notify Admin
    const io = getIO();
    const adminUserId = req.user.id;
    const notification = await createNotification({
      title: "Schedule Generated",
      message: `Schedule generated successfully for location ${location_id}.`,
      type: "SCHEDULE",
      user_id: adminUserId,
    });
    io.to(adminUserId.toString()).emit("newNotification", notification);

    res.status(200).json({ schedule: scheduleArray });
  } catch (error) {
    console.error("❌ Error generating schedule:", error);
    res
      .status(500)
      .json({ error: error.message || "Failed to generate schedule." });
  }
};

// Admin saves generated schedule
exports.saveSchedule = async (req, res) => {
  try {
    const { schedule } = req.body;
    const admin_id = req.user.id;
    if (!Array.isArray(schedule) || schedule.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or empty schedule data." });
    }

    const result = await ScheduleService.saveGeneratedSchedule(
      schedule,
      admin_id
    );

    // Notify Students
    const io = getIO();
    const studentIds = [...new Set(schedule.map((s) => s.studAssistance_id))];
    for (const studId of studentIds) {
      const student = await prisma.studentAssistant.findUnique({
        where: { stud_Assistance_id: studId },
        select: { user: { select: { user_id: true } }, name: true },
      });
      if (student) {
        const notification = await createNotification({
          title: "New Schedule Published",
          message: `Your shifts for this month have been published.`,
          type: "SCHEDULE",
          user_id: student.user.user_id,
        });
        io.to(student.user.user_id.toString()).emit(
          "newNotification",
          notification
        );
      }
    }

    res.status(201).json(result);
  } catch (error) {
    console.error("❌ Error saving schedule:", error);
    res
      .status(500)
      .json({ error: error.message || "Failed to save schedule." });
  }
};

// Student helper: expose last timetable upload timestamp
exports.getTimetableMeta = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    const latest = await prisma.timetable.findFirst({
      where: { studAssi_id },
      orderBy: { updated_Date: "desc" },
      select: {
        timetable_id: true,
        created_Date: true,
        updated_Date: true,
      },
    });

    res.json({
      success: true,
      lastUploadedAt: latest ? latest.updated_Date || latest.created_Date : null,
    });
  } catch (error) {
    console.error("❌ Error fetching timetable meta:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch timetable info.",
    });
  }
};

exports.getTimetableStatusByLocation = async (req, res) => {
  try {
    const adminId = req.user.id;
    const locationId = Number(req.params.locationId || req.query.location_id);

    if (!locationId || Number.isNaN(locationId)) {
      return res.status(400).json({
        success: false,
        message: "Missing or invalid location_id",
      });
    }

    const location = await prisma.location.findFirst({
      where: { location_id: locationId, admin_id: adminId },
      select: { location_id: true, name: true },
    });

    if (!location) {
      return res.status(403).json({
        success: false,
        message: "Location not found or you do not have access to it",
      });
    }

    const assistants = await prisma.studentAssistant.findMany({
      where: { location_id: locationId },
      select: {
        stud_Assistance_id: true,
        name: true,
        status: true,
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    if (!assistants.length) {
      return res.json({
        success: true,
        location: {
          id: location.location_id,
          name: location.name,
        },
        assistants: [],
        uploaded: [],
        missing: [],
      });
    }

    const assistantIds = assistants.map((a) => a.stud_Assistance_id);

    const timetables = await prisma.timetable.findMany({
      where: {
        studAssi_id: { in: assistantIds },
      },
      orderBy: { updated_Date: "desc" },
      select: {
        studAssi_id: true,
        updated_Date: true,
        created_Date: true,
      },
    });

    const latestUploadMap = new Map();
    timetables.forEach((entry) => {
      if (!latestUploadMap.has(entry.studAssi_id)) {
        latestUploadMap.set(
          entry.studAssi_id,
          entry.updated_Date || entry.created_Date
        );
      }
    });

    const uploaded = [];
    const missing = [];

    assistants.forEach((assistant) => {
      const lastUploadedAt = latestUploadMap.get(assistant.stud_Assistance_id);
      const base = {
        stud_Assistance_id: assistant.stud_Assistance_id,
        name: assistant.name,
        email: assistant.user?.email || null,
        status: assistant.status,
        lastUploadedAt,
      };
      if (lastUploadedAt) {
        uploaded.push(base);
      } else {
        missing.push(base);
      }
    });

    res.json({
      success: true,
      location: {
        id: location.location_id,
        name: location.name,
      },
      assistants: assistants.map((assistant) => ({
        stud_Assistance_id: assistant.stud_Assistance_id,
        name: assistant.name,
        email: assistant.user?.email || null,
        status: assistant.status,
      })),
      uploaded,
      missing,
    });
  } catch (error) {
    console.error("❌ Error fetching timetable status:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch timetable status.",
    });
  }
};
