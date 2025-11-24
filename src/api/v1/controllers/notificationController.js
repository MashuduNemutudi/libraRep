const prisma = require("../../../config/prisma");
const { getIO } = require("../../../socket");
const {
  createNotification,
  getUserNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllUserNotifications,
} = require("../../../services/notificationService");

const resolveUserIdFromRole = async (role, roleSpecificId) => {
  if (!role || !roleSpecificId) return null;
  if (role.toLowerCase() === "admin") {
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: roleSpecificId },
      select: { user_id: true },
    });
    return admin?.user_id || null;
  }
  if (role.toLowerCase() === "assistant") {
    const assistant = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: roleSpecificId },
      select: { user_id: true },
    });
    return assistant?.user_id || null;
  }
  return null;
};

const requireAuthUserId = async (req, res) => {
  const userId = await resolveUserIdFromRole(req.user?.role, req.user?.id);
  if (!userId) {
    res.status(403).json({
      success: false,
      message: "User profile not found for notifications.",
    });
    return null;
  }
  return userId;
};

// Create a new notification (for the authenticated user)
exports.createNotification = async (req, res) => {
  try {
    const { title, message, type } = req.body;
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;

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
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
    const notifications = await getUserNotifications(user_id);
    return res.status(200).json(notifications);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Get unread notifications for the authenticated user
exports.getUnreadNotifications = async (req, res) => {
  try {
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
    const unread = await getUnreadNotifications(user_id);
    return res.status(200).json(unread);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Mark a single notification as read
exports.markNotificationAsRead = async (req, res) => {
  try {
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
    const { id } = req.params;
    const updated = await markAsRead(parseInt(id), user_id);
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Notification not found." });
    }
    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Mark all notifications as read for the authenticated user
exports.markAllNotificationsAsRead = async (req, res) => {
  try {
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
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
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
    const { id } = req.params;
    const deleted = await deleteNotification(parseInt(id), user_id);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Notification not found." });
    }
    return res.status(200).json({ message: "Notification deleted." });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// Delete all notifications for the authenticated user
exports.deleteAllNotifications = async (req, res) => {
  try {
    const user_id = await requireAuthUserId(req, res);
    if (!user_id) return;
    await deleteAllUserNotifications(user_id);
    return res.status(200).json({ message: "All notifications deleted." });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

exports.broadcastToAdmins = async (req, res) => {
  try {
    const { title, message, type = "leave_request", senderName, senderId } = req.body;

    const admins = await prisma.administrator.findMany({
      include: { user: true }
    });

    const io = getIO();
    const notifications = [];

    for (const admin of admins) {
      const notif = await prisma.notification.create({
        data: {
          title,
          message,
          type,
          user_id: admin.user.user_id,
        },
      });

      notifications.push(notif);

      if (io) {
        io.to(admin.user.user_id.toString()).emit("newNotification", {
          ...notif,
          id: notif.id.toString(),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isRead: false,
          navigationPath: type === 'leave_request' ? '/Admin/request-approval' : undefined,
          senderId,
        });
      }
    }

    res.json({ success: true, count: notifications.length });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Failed to notify admins" });
  }
};

// Admin sends notification to their student assistants
exports.sendAdminNotification = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { title, message, studentIds = [], type = "SYSTEM" } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "Title and message are required.",
      });
    }

    const admin = await prisma.administrator.findUnique({
      where: { admin_id: adminId },
      select: { admin_id: true },
    });

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Admin profile not found.",
      });
    }

    const filters = {
      createdBy: admin.admin_id,
      status: "ACTIVE",
    };

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      filters.stud_Assistance_id = {
        in: studentIds.map((id) => Number(id)).filter(Boolean),
      };
    }

    const recipients = await prisma.studentAssistant.findMany({
      where: filters,
      select: {
        stud_Assistance_id: true,
        name: true,
        campus: true,
        user: { select: { user_id: true, email: true } },
      },
    });

    if (recipients.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No student assistants found for this admin.",
      });
    }

    const io = (() => {
      try {
        return getIO();
      } catch {
        return null;
      }
    })();

    const notifications = [];
    for (const student of recipients) {
      const notification = await createNotification({
        title,
        message,
        type,
        user_id: student.user.user_id,
      });

      notifications.push({
        ...notification,
        student: {
          id: student.stud_Assistance_id,
          name: student.name,
          email: student.user.email,
          campus: student.campus,
        },
      });

      if (io) {
        io.to(student.user.user_id.toString()).emit(
          "newNotification",
          notification
        );
      }
    }

    return res.status(201).json({
      success: true,
      count: notifications.length,
      message: `Notification sent to ${notifications.length} student assistant(s).`,
      notifications,
    });
  } catch (error) {
    console.error("Error sending admin notification:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send notification.",
    });
  }
};
