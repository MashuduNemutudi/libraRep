const express = require("express");
const router = express.Router();
const shiftExchangeController = require("../controllers/shiftExchangeController");
const authenticate = require("../middlewares/authenticate");
const {
  validateShiftExchangeRequest,
  validateShiftExchangeResponse,
} = require("../middlewares/shiftExchangeMiddleware");

// Student creates a shift exchange
router.post(
  "/",
  authenticate("assistant"),
  validateShiftExchangeRequest,
  shiftExchangeController.requestExchange
);

// Broadcast shift exchange to all students under same admin
router.post(
  "/broadcast",
  authenticate("assistant"),
  validateShiftExchangeRequest,
  shiftExchangeController.broadcastRequestExchange
);

// Respond to a shift exchange (accept/reject)
router.put(
  "/:id/respond",
  authenticate("assistant"),
  validateShiftExchangeResponse,
  shiftExchangeController.respondToExchange
);

// Student views their exchanges
router.get(
  "/my-exchanges",
  authenticate("assistant"),
  shiftExchangeController.getMyExchanges
);

// Student views pending requests
router.get(
  "/pending",
  authenticate("assistant"),
  shiftExchangeController.getPendingRequests
);

// Admin views all exchanges
router.get(
  "/all",
  authenticate("admin"),
  shiftExchangeController.listAllExchanges
);

module.exports = router;
