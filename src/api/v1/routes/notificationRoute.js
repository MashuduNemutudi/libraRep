//notificationRoute.js
const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notificationController");
const validateNotification = require("../middlewares/validateNotification");
const authenticate = require("../middlewares/authenticate");

// Create a new notification
router.post(
  "/createNotification",
  authenticate("admin", "assistant"),
  validateNotification,
  notificationController.createNotification
);

// Get all notifications for the authenticated user
router.get(
  "/getNotifications",
  authenticate("admin", "assistant"),
  notificationController.getNotifications
);

// routes/notificationRoutes.js
router.post("/admin/broadcast", 
  authenticate("assistant"), 
  notificationController.broadcastToAdmins);

// Get unread notifications
router.get(
  "/unreadNotifications",
  authenticate("admin", "assistant"),
  notificationController.getUnreadNotifications
);

// Mark a single notification as read
router.put(
  "/readNotification/:id",
  authenticate("admin", "assistant"),
  notificationController.markNotificationAsRead
);

// Mark all notifications as read
router.put(
  "/read-all",
  authenticate("admin", "assistant"),
  notificationController.markAllNotificationsAsRead
);

// Delete a single notification
router.delete(
  "/deleteNotification/:id",
  authenticate("admin", "assistant"),
  notificationController.deleteNotification
);

// Delete all notifications for the authenticated user
router.delete(
  "/deleteNotifications/all",
  authenticate("admin", "assistant"),
  notificationController.deleteAllNotifications
);

// Admin broadcast to their student assistants
router.post(
  "/admin/broadcast",
  authenticate("admin"),
  notificationController.sendAdminNotification
);

module.exports = router;
