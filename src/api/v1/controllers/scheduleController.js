const ScheduleService = require("../../../services/scheduleService");
const prisma = require("../../../config/prisma");

exports.submitTimetable = async (req, res) => {
  try {
    const studAssi_id = req.user.id; // from authenticated student
    const { timetable } = req.body;

    if (!Array.isArray(timetable) || timetable.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid or empty timetable data.",
      });
    }

    const result = await ScheduleService.saveTimetable(studAssi_id, timetable);
    res.status(201).json(result);
  } catch (error) {
    console.error("❌ Error saving timetable:", error);
    res
      .status(500)
      .json({ error: error.message || "Failed to save timetable." });
  }
};

exports.generateSchedule = async (req, res) => {
  try {
    const { location_id } = req.body;

    if (!location_id) {
      return res.status(400).json({
        success: false,
        message: "Missing location_id",
      });
    }

    // Fetch timetables for students working in the specified location
    const studentTimetables = await prisma.timetable.findMany({
      where: {
        studentAssistant: {
          location_id: location_id,
        },
      },
      include: {
        studentAssistant: true,
      },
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

    res.status(200).json({ schedule: scheduleArray });
  } catch (error) {
    console.error("❌ Error generating schedule:", error);
    res
      .status(500)
      .json({ error: error.message || "Failed to generate schedule." });
  }
};

exports.saveSchedule = async (req, res) => {
  try {
    const { schedule } = req.body;
    const admin_id = req.user.id; // from authenticated admin

    if (!Array.isArray(schedule) || schedule.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid or empty schedule data.",
      });
    }

    const result = await ScheduleService.saveGeneratedSchedule(
      schedule,
      admin_id
    );
    res.status(201).json(result);
  } catch (error) {
    console.error("❌ Error saving schedule:", error);
    res
      .status(500)
      .json({ error: error.message || "Failed to save schedule." });
  }
};
