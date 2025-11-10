const express = require("express");
const authenticate = require("../middlewares/authenticate");
const ShiftController = require("../controllers/shiftController");

const router = express.Router();

// CRUD routes
router.post("/", authenticate("admin"), ShiftController.createShift);
router.get(
  "/",
  authenticate("admin", "assistant"),
  ShiftController.getAllShifts
);

router.get(
  "/:id",
  authenticate("admin", "assistant"),
  ShiftController.getShiftById
);
router.put("/:id", authenticate("admin"), ShiftController.updateShift);
router.delete("/:id", authenticate("admin"), ShiftController.deleteShift);

// Advanced queries
router.get(
  "/student/:studentId",
  authenticate("admin", "assistant"),
  ShiftController.getShiftsForStudentMonth
);
router.get(
  "/location/:locationId",
  authenticate("admin", "assistant"),
  ShiftController.getShiftsForLocation
);
router.get(
  "/admin/all",
  authenticate("admin"),
  ShiftController.getShiftsForAdmin
);

module.exports = router;
