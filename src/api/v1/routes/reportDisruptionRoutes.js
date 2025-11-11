const express = require("express");
const router = express.Router();
const reportDisruptionController = require("../controllers/reportDisruptionController");
const authenticate = require("../middlewares/authenticate");

// Student reports disruption
router.post(
  "/report-disruption",
  authenticate("assistant"),
  reportDisruptionController.reportDisruption
);

// Admin approves student-reported disruption
router.put(
  "/approve-disruption/:closure_id",
  authenticate("admin"),
  reportDisruptionController.approveStudentDisruption
);

// Admin logs disruption directly
router.post(
  "/log-disruption",
  authenticate("admin"),
  reportDisruptionController.logAdminDisruption
);

// Fetch disruptions
router.get(
  "/disruptions",
  authenticate(),
  reportDisruptionController.getAllDisruptions
);
router.get(
  "/disruptions/location/:location_id",
  authenticate(),
  reportDisruptionController.getDisruptionsByLocation
);
router.get(
  "/disruptions/student-reported",
  authenticate("admin"),
  reportDisruptionController.getStudentReportedClosures
);
router.get(
  "/disruptions/admin-logged",
  authenticate("admin"),
  reportDisruptionController.getAdminLoggedClosures
);

module.exports = router;
