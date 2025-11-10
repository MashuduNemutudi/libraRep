const express = require("express");
const router = express.Router();
const shiftExchangeController = require("../controllers/shiftExchangeController");
const authenticate = require("../middlewares/authenticate");

// Student Assistant routes
router.post(
  "/",
  authenticate("assistant"),
  express.json(),
  shiftExchangeController.requestExchange
);

//This will braodcast the shift exhange to all the students under the same admin
router.post(
  "/broadcast",
  authenticate("assistant"),
  express.json(),
  shiftExchangeController.broadcastRequestExchange
);

router.get(
  "/my-exchanges",
  authenticate("assistant"),
  shiftExchangeController.getMyExchanges
);

router.get(
  "/pending",
  authenticate("assistant"),
  shiftExchangeController.getPendingRequests
);

router.put(
  "/:id/respond",
  authenticate("assistant"),
  express.json(),
  shiftExchangeController.respondToExchange
);

// Admin routes
router.get(
  "/all",
  authenticate("admin"),
  shiftExchangeController.listAllExchanges
);

module.exports = router;
