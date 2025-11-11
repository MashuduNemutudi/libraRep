const {
  requestExchange,
  broadcastRequestExchange,
  listAll,
  respondToExchange,
  getMyExchanges,
  getPendingRequestsForStudent,
} = require("../../../services/shiftExchangeService");
const prisma = require("../../../config/prisma");

const { getIO } = require("../../../socket");

const { createNotification } = require("../../../services/notificationService");

exports.requestExchange = async (req, res) => {
  try {
    const requester_id = req.user.id;
    const { shiftFK_id, specific_assistant_id, reason } = req.body;

    const newExchange = await requestExchange({
      shiftFK_id: parseInt(shiftFK_id),
      requester_id,
      accepter_id: null,
      specific_assistant_id: specific_assistant_id
        ? parseInt(specific_assistant_id)
        : null,
      reason: reason.trim(),
    });

    const requester = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: requester_id },
      include: { administrator: true },
    });

    const io = getIO();

    // ✅ Notify Admin
    if (requester && requester.administrator) {
      const adminNotification = await createNotification({
        title: "New Shift Exchange Request",
        message: `${requester.name} requested a shift exchange.`,
        type: "EXCHANGE",
        user_id: requester.administrator.user_id,
      });
      io.to(requester.administrator.user_id.toString()).emit(
        "newNotification",
        adminNotification
      );
    }

    // ✅ Notify Other Students
    const students = await prisma.studentAssistant.findMany({
      where: {
        location_id: requester.location_id,
        campus: requester.campus,
        createdBy: requester.createdBy,
        stud_Assistance_id: { not: requester_id },
        status: "ACTIVE",
      },
      select: { user: { select: { user_id: true } }, name: true },
    });

    for (const student of students) {
      const studentNotification = await createNotification({
        title: "Shift Exchange Available",
        message: `${requester.name} wants to exchange a shift. Check pending requests.`,
        type: "EXCHANGE",
        user_id: student.user.user_id,
      });
      io.to(student.user.user_id.toString()).emit(
        "newNotification",
        studentNotification
      );
    }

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

/**
 * Broadcast shift exchange request
 */
exports.broadcastRequestExchange = async (req, res) => {
  try {
    const requester_id = req.user.id;
    const { shiftFK_id, reason } = req.body;

    const exchange = await broadcastRequestExchange({
      shiftFK_id: parseInt(shiftFK_id),
      requester_id,
      reason: reason.trim(),
    });

    const requester = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: requester_id },
      include: { administrator: true },
    });

    const io = getIO();

    // ✅ Notify Admin
    if (requester && requester.administrator) {
      const adminNotification = await createNotification({
        title: "Shift Exchange Broadcasted",
        message: `${requester.name} broadcasted a shift exchange request.`,
        type: "EXCHANGE",
        user_id: requester.administrator.user_id,
      });
      io.to(requester.administrator.user_id.toString()).emit(
        "newNotification",
        adminNotification
      );
    }

    // ✅ Notify Other Students
    const students = await prisma.studentAssistant.findMany({
      where: {
        createdBy: requester.createdBy,
        stud_Assistance_id: { not: requester_id },
        status: "ACTIVE",
      },
      select: { user: { select: { user_id: true } }, name: true },
    });

    for (const student of students) {
      const studentNotification = await createNotification({
        title: "Shift Exchange Available",
        message: `${requester.name} wants to exchange a shift. Check pending requests.`,
        type: "EXCHANGE",
        user_id: student.user.user_id,
      });
      io.to(student.user.user_id.toString()).emit(
        "newNotification",
        studentNotification
      );
    }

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
 * Respond to a shift exchange (accept or reject)
 */
exports.respondToExchange = async (req, res) => {
  try {
    const exchange_id = parseInt(req.params.id);
    const { status, return_shift_id } = req.body;
    const studAssi_id = req.user.id;

    const updatedExchange = await respondToExchange(
      exchange_id,
      status,
      studAssi_id,
      return_shift_id ? parseInt(return_shift_id) : null
    );

    const io = getIO();

    if (status === "ACCEPTED") {
      // ✅ Notify Requester
      const requesterNotification = await createNotification({
        title: "Shift Exchange Accepted",
        message: `${
          updatedExchange.accepter.name
        } accepted your exchange. You will work on ${updatedExchange.return_shift.shift_date.toLocaleDateString()}.`,
        type: "EXCHANGE",
        user_id: updatedExchange.requester.user.user_id,
      });
      io.to(updatedExchange.requester.user.user_id.toString()).emit(
        "newNotification",
        requesterNotification
      );

      // ✅ Notify Admin
      const adminUserId =
        updatedExchange.administrator?.user_id ||
        updatedExchange.requester.createdBy;
      if (adminUserId) {
        const adminNotification = await createNotification({
          title: "Shift Exchange Completed",
          message: `${updatedExchange.requester.name} exchanged a shift with ${updatedExchange.accepter.name}.`,
          type: "EXCHANGE",
          user_id: adminUserId,
        });
        io.to(adminUserId.toString()).emit(
          "newNotification",
          adminNotification
        );
      }
    }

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

// Other functions remain unchanged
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
