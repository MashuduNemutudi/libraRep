/**
 * Middleware to validate creating a shift exchange request
 */
function validateShiftExchangeRequest(req, res, next) {
  const { shiftFK_id, reason } = req.body;

  if (!shiftFK_id || !reason || reason.trim() === "") {
    return res.status(400).json({
      success: false,
      message: "shiftFK_id and reason are required.",
    });
  }

  if (isNaN(Number(shiftFK_id))) {
    return res.status(400).json({
      success: false,
      message: "shiftFK_id must be a valid numeric ID.",
    });
  }

  next();
}

/**
 * Middleware to validate responding to a shift exchange request
 */
function validateShiftExchangeResponse(req, res, next) {
  const { status, return_shift_id } = req.body;

  if (!status) {
    return res.status(400).json({
      success: false,
      message: "status is required.",
    });
  }

  const validStatuses = ["ACCEPTED", "REJECTED"];
  if (!validStatuses.includes(status.toUpperCase())) {
    return res.status(400).json({
      success: false,
      message: `Invalid status value. Must be one of: ${validStatuses.join(
        ", "
      )}.`,
    });
  }

  if (status.toUpperCase() === "ACCEPTED" && !return_shift_id) {
    return res.status(400).json({
      success: false,
      message: "return_shift_id is required when accepting an exchange.",
    });
  }

  req.body.status = status.toUpperCase();
  next();
}

module.exports = {
  validateShiftExchangeRequest,
  validateShiftExchangeResponse,
};
