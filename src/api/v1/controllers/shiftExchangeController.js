const {
  requestExchange,
  broadcastRequestExchange,
  listAll,
  respondToExchange,
  getMyExchanges,
  getPendingRequestsForStudent,
} = require("../../../services/shiftExchangeService");

/**
 * Request a new shift exchange
 */
exports.requestExchange = async (req, res) => {
  try {
    const requester_id = req.user.id;
    const { shiftFK_id, specific_assistant_id, reason } = req.body;

    if (!shiftFK_id) {
      return res
        .status(400)
        .json({ success: false, message: "shiftFK_id is required." });
    }

    if (!reason || reason.trim() === "") {
      return res
        .status(400)
        .json({ success: false, message: "reason is required." });
    }

    const newExchange = await requestExchange({
      shiftFK_id: parseInt(shiftFK_id),
      requester_id,
      accepter_id: null,
      specific_assistant_id: specific_assistant_id
        ? parseInt(specific_assistant_id)
        : null,
      reason: reason.trim(),
    });

    res.status(201).json({
      success: true,
      message: specific_assistant_id
        ? "Shift exchange request sent to specific student assistant."
        : "Shift exchange request broadcasted to all students in your location, campus, and schedule type.",
      data: newExchange,
    });
  } catch (error) {
    console.error("Error creating shift exchange:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating shift exchange request.",
    });
  }
};

exports.broadcastRequestExchange = async (req, res) => {
  try {
    const requester_id = req.user.id;
    const { shiftFK_id, reason } = req.body;

    if (!shiftFK_id || !reason || reason.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "shiftFK_id and reason are required.",
      });
    }

    const exchange = await broadcastRequestExchange({
      shiftFK_id: parseInt(shiftFK_id),
      requester_id,
      reason: reason.trim(),
    });

    res.status(201).json({
      success: true,
      message:
        "Broadcast shift exchange request sent to all assistants under the same admin.",
      data: exchange,
    });
  } catch (error) {
    console.error("Error broadcasting shift exchange:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error broadcasting shift exchange request.",
    });
  }
};

/**
 * Get all shift exchange requests (Admin view)
 */
exports.listAllExchanges = async (req, res) => {
  try {
    const exchanges = await listAll();
    res.status(200).json({
      success: true,
      message: "Shift exchange requests retrieved successfully.",
      count: exchanges.length,
      data: exchanges,
    });
  } catch (error) {
    console.error("Error fetching shift exchanges:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching shift exchange requests.",
      error: error.message,
    });
  }
};

/**
 * Respond to a shift exchange (accept or reject)
 */
exports.respondToExchange = async (req, res) => {
  try {
    const exchange_id = parseInt(req.params.id);
    const { status, return_shift_id } = req.body;
    const studAssi_id = req.user.id;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "status is required (ACCEPTED or REJECTED).",
      });
    }

    const validStatuses = ["ACCEPTED", "REJECTED"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(", ")}`,
      });
    }

    if (status === "ACCEPTED" && !return_shift_id) {
      return res.status(400).json({
        success: false,
        message: "return_shift_id is required when accepting an exchange.",
      });
    }

    const updatedExchange = await respondToExchange(
      exchange_id,
      status,
      studAssi_id,
      return_shift_id ? parseInt(return_shift_id) : null
    );

    res.status(200).json({
      success: true,
      message:
        status === "ACCEPTED"
          ? "Shift exchange accepted! Your shifts have been swapped."
          : "Shift exchange request rejected.",
      data: updatedExchange,
    });
  } catch (error) {
    console.error("Error updating shift exchange:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating shift exchange request.",
    });
  }
};
/**
 * Get my shift exchanges (as requester or accepter)
 */
exports.getMyExchanges = async (req, res) => {
  try {
    const studAssi_id = req.user.id;

    if (!studAssi_id || isNaN(parseInt(studAssi_id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid student assistant ID",
      });
    }

    const exchanges = await getMyExchanges(studAssi_id);

    res.status(200).json({
      success: true,
      message: "Shift exchanges retrieved successfully.",
      count: exchanges.length,
      data: exchanges,
    });
  } catch (error) {
    console.error("❌ Error fetching shift exchanges:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching shift exchanges.",
    });
  }
};

/**
 * Get pending shift exchange requests (requests I can accept)
 */
exports.getPendingRequests = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    const requests = await getPendingRequestsForStudent(studAssi_id);

    res.status(200).json({
      success: true,
      message: "Pending shift exchange requests retrieved successfully.",
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    console.error("Error fetching pending requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching pending requests.",
    });
  }
};
