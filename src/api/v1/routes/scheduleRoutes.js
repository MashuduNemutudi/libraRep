const express = require("express");
const authenticate = require("../middlewares/authenticate");
const scheduleController = require("../controllers/scheduleController");

const router = express.Router();

// Student Assistant submits timetable
router.post(
  "/submit-timetable",
  authenticate("assistant"),
  scheduleController.submitTimetable
);

// Admin generates schedule using Gemini AI
router.post(
  "/generate-schedule",
  authenticate("admin"),
  scheduleController.generateSchedule
);

// Admin saves generated schedule to database
router.post(
  "/save-schedule",
  authenticate("admin"),
  scheduleController.saveSchedule
);

router.get(
  "/timetable-meta",
  authenticate("assistant"),
  scheduleController.getTimetableMeta
);

router.get(
  "/location/:locationId/timetable-status",
  authenticate("admin"),
  scheduleController.getTimetableStatusByLocation
);

module.exports = router;
