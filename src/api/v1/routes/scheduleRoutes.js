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

module.exports = router;
