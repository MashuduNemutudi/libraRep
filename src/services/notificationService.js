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
const markAsRead = async (notificationId, user_id) => {
  const updated = await prisma.notification.updateMany({
    where: { id: notificationId, user_id },
    data: { isRead: true },
  });

  if (!updated.count) return null;

  return await prisma.notification.findUnique({
    where: { id: notificationId },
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
const deleteNotification = async (notificationId, user_id) => {
  const deleted = await prisma.notification.deleteMany({
    where: { id: notificationId, user_id },
  });

  return deleted.count > 0;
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
