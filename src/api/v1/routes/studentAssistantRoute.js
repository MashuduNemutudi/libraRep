//studentAssistantRoute
const express = require("express");
const router = express.Router();
const studentAssistantController = require("../controllers/studentAssistantController");
const authenticate = require("../middlewares/authenticate");
const uploadMiddleware = require("../middlewares/uploadMiddleware");

router.post(
  "/addStudentAssistant",
  authenticate('admin'),
  studentAssistantController.addStudentAssistant
);

router.get(
  "/displayAllStudentAssistants",
  authenticate('admin'),
  studentAssistantController.displayAllStudentAssistants
);

router.get(
  "/displayStudentAssitantByEmail",
  authenticate('admin'),
  studentAssistantController.displayStudentAssistantByEmail
);

router.delete(
  "/removeStudentAssitantByEmail",
  authenticate('admin'),
  studentAssistantController.removeStudentAssistantByEmail
);

router.delete(
  "/hardDeleteStudentAssistant",
  authenticate('admin'),
  studentAssistantController.hardDeleteStudentAssistantByEmail
);

// Student Assistant routes
router.put(
  "/uploadTimetable",
  authenticate('assistant'),
  uploadMiddleware,
  studentAssistantController.uploadTimetable
);

router.get(
  "/myShifts",
  authenticate('assistant'),
  studentAssistantController.getMyShifts
);

router.get(
  "/studentsInMyLocation",
  authenticate('assistant'),
  studentAssistantController.getStudentsInMyLocation
);

module.exports = router;

