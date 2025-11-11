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

    const studentTimetables = await prisma.timetable.findMany({
      where: { studentAssistant: { location_id: location_id } },
      include: { studentAssistant: true },
    });

    if (studentTimetables.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No student timetables found for this location.",
      });
    }

    const scheduleArray = await ScheduleService.generateShiftSchedule(
      studentTimetables,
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
