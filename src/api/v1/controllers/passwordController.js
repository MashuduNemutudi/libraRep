const EmailService = require("../../../services/emailService");
const authService = require("../../../services/authServices");

/* ===========================
   UPDATE PASSWORD (AUTH USERS)
=========================== */
exports.updatePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 8 || newPassword.length > 12) {
      return res.status(400).json({
        success: false,
        message: "New password must be between 8 and 12 characters",
      });
    }

    await authService.updatePassword(userId, role, currentPassword, newPassword);

    res.json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    console.error("Error updating password:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating password",
    });
  }
};

/* ===========================
   RESET PASSWORD WITH CODE
=========================== */
exports.resetPasswordWithCode = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Email, code, and new password are required",
      });
    }

    // Perform the reset
    const response = await authService.resetPasswordWithCode(
      email,
      code,
      newPassword
    );

    // If failed
    if (!response.success) {
      return res.status(400).json(response);
    }

    // Get user for personalization
    const user = typeof authService.getUserByEmail === "function"
      ? await authService.getUserByEmail(email)
      : null;

    // Send confirmation email
    try {
      const sendResult = await EmailService.sendPasswordChangedConfirmation(
        email,
        user?.name
      );

      if (sendResult?.sent) {
        console.log(`Password changed email sent to ${email}`);
      } else {
        console.warn(`Password change email NOT sent to ${email}`, sendResult);
      }
    } catch (mailErr) {
      console.error("Error sending password-changed email:", mailErr);
    }

    // Return success response
    return res.json(response);

  } catch (error) {
    console.error("Error resetting password:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Error resetting password",
    });
  }
};

/* ===========================
   VERIFY RESET CODE
=========================== */
exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: "Email and code are required",
      });
    }

    const response = await authService.verifyResetCode(email, code);
    res.json(response);
  } catch (error) {
    console.error("Error verifying reset code:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Error verifying reset code",
    });
  }
};

exports.requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const response = await authService.requestPasswordReset(email);
    return res.json(response);

  } catch (error) {
    console.error("Error requesting password reset:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Error requesting password reset",
    });
  }
};

