const express = require("express");
const router = express.Router();
const reportDisruptionController = require("../controllers/reportDisruptionController");
const authenticate = require("../middlewares/authenticate");

// Alias routes to support existing frontend paths without /disruptions prefix
router.get(
  "/",
  authenticate("admin"),
  reportDisruptionController.getAllDisruptions
);
router.get(
  "/student-reported",
  authenticate("admin"),
  reportDisruptionController.getStudentReportedClosures
);
router.get(
  "/admin-logged",
  authenticate("admin"),
  reportDisruptionController.getAdminLoggedClosures
);

// Student reports disruption
router.post(
  "/report",
  authenticate("admin"),
  reportDisruptionController.reportDisruption
);
// legacy path support
router.post(
  "/report-disruption",
  authenticate("admin"),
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
