const prisma = require("../config/prisma");

// Create a new notification
const createNotification = async ({ title, message, type, user_id }) => {
  return await prisma.notification.create({
    data: {
      title,
      message,
      type,
      user_id,
    },
  });
};

// Get all notifications for a user
const getUserNotifications = async (user_id) => {
  return await prisma.notification.findMany({
    where: { user_id },
    orderBy: { createdAt: "desc" },
  });
};

// Get unread notifications for a user
const getUnreadNotifications = async (user_id) => {
  return await prisma.notification.findMany({
    where: {
      user_id,
      isRead: false,
    },
    orderBy: { createdAt: "desc" },
  });
};

// Mark a single notification as read
const markAsRead = async (notificationId) => {
  return await prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
};

// Mark all notifications as read for a user
const markAllAsRead = async (user_id) => {
  return await prisma.notification.updateMany({
    where: {
      user_id,
      isRead: false,
    },
    data: { isRead: true },
  });
};

// Delete a single notification
const deleteNotification = async (notificationId) => {
  return await prisma.notification.delete({
    where: { id: notificationId },
  });
};

// Delete all notifications for a user
const deleteAllUserNotifications = async (user_id) => {
  return await prisma.notification.deleteMany({
    where: { user_id },
  });
};

module.exports = {
  createNotification,
  getUserNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllUserNotifications,
};
