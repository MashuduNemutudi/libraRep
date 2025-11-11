const prisma = require("../config/prisma");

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

const getUserNotifications = async (user_id) => {
  return await prisma.notification.findMany({
    where: { user_id },
    orderBy: { createdAt: "desc" },
  });
};

const getUnreadNotifications = async (user_id) => {
  return await prisma.notification.findMany({
    where: {
      user_id,
      isRead: false,
    },
    orderBy: { createdAt: "desc" },
  });
};

const markAsRead = async (notificationId) => {
  return await prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
};

const markAllAsRead = async (user_id) => {
  return await prisma.notification.updateMany({
    where: {
      user_id,
      isRead: false,
    },
    data: { isRead: true },
  });
};

const deleteNotification = async (notificationId) => {
  return await prisma.notification.delete({
    where: { id: notificationId },
  });
};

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
