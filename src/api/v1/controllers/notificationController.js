const {
  createNotification,
  getUserNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllUserNotifications,
} = require("../../../services/notificationService");

// Create a new notification
exports.createNotification = async (req, res) => {
  try {
    const { title, message, type } = req.body;
    const user_id = req.user.id;

    const notification = await createNotification({
      title,
      message,
      type,
      user_id,
    });
    return res.status(201).json(notification);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Get all notifications for the authenticated user
exports.getNotifications = async (req, res) => {
  try {
    const user_id = req.user.id;
    const notifications = await getUserNotifications(user_id);
    return res.status(200).json(notifications);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Get unread notifications for the authenticated user
exports.getUnreadNotifications = async (req, res) => {
  try {
    const user_id = req.user.id;
    const unread = await getUnreadNotifications(user_id);
    return res.status(200).json(unread);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Mark a single notification as read
exports.markNotificationAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await markAsRead(parseInt(id));
    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Mark all notifications as read for the authenticated user
exports.markAllNotificationsAsRead = async (req, res) => {
  try {
    const user_id = req.user.id;
    await markAllAsRead(user_id);
    return res
      .status(200)
      .json({ message: "All notifications marked as read." });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Delete a single notification
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    await deleteNotification(parseInt(id));
    return res.status(200).json({ message: "Notification deleted." });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Delete all notifications for the authenticated user
exports.deleteAllNotifications = async (req, res) => {
  try {
    const user_id = req.user.id;
    await deleteAllUserNotifications(user_id);
    return res.status(200).json({ message: "All notifications deleted." });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
