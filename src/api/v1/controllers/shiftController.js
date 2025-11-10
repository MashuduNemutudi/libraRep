const ShiftService = require("../../../services/shiftService");

exports.createShift = async (req, res) => {
  try {
    const shift = await ShiftService.createShift(req.body);
    res.status(201).json({ message: "Shift created", shift });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getAllShifts = async (req, res) => {
  try {
    const shifts = await ShiftService.getAllShifts();
    res.status(200).json({ count: shifts.length, shifts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getShiftById = async (req, res) => {
  try {
    const shift = await ShiftService.getShiftById(parseInt(req.params.id));
    if (!shift) return res.status(404).json({ message: "Shift not found" });
    res.status(200).json({ shift });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateShift = async (req, res) => {
  try {
    const updated = await ShiftService.updateShift(
      parseInt(req.params.id),
      req.body
    );
    res.status(200).json({ message: "Shift updated", shift: updated });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteShift = async (req, res) => {
  try {
    await ShiftService.deleteShift(parseInt(req.params.id));
    res
      .status(200)
      .json({ message: "Shift deleted", deletedShiftId: req.params.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getShiftsForStudentMonth = async (req, res) => {
  try {
    const studentId = parseInt(req.params.studentId);
    const year = parseInt(req.query.year);
    const month = parseInt(req.query.month);
    const shifts = await ShiftService.getShiftsForStudentMonth(
      studentId,
      year,
      month
    );
    res.status(200).json({ count: shifts.length, shifts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getShiftsForLocation = async (req, res) => {
  try {
    const locationId = parseInt(req.params.locationId);
    const shifts = await ShiftService.getShiftsForLocation(locationId);
    res.status(200).json({ count: shifts.length, shifts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getShiftsForAdmin = async (req, res) => {
  try {
    const adminId = req.user.id;
    const shifts = await ShiftService.getShiftsForAdmin(adminId);
    res.status(200).json({ count: shifts.length, shifts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
