/**
 * Email Service
 * Sends emails using nodemailer with SMTP
 */

const nodemailer = require("nodemailer");

// Function to get email configuration (reads from env each time)
const getEmailConfig = () => {
  return {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  };
};

// Function to get or create transporter (lazy initialization)
const getTransporter = () => {
  const emailConfig = getEmailConfig();

  // Check if credentials are provided
  if (!emailConfig.auth.user || !emailConfig.auth.pass) {
    return null;
  }

  // Create transporter with current configuration
  return nodemailer.createTransport(emailConfig);
};

class EmailService {
  /**
   * Send email with credentials to student assistant
   */
  static async sendCredentials(email, password, name) {
    const transporter = getTransporter();
    const emailConfig = getEmailConfig();

    if (!transporter) {
      console.warn(
        "Email service not configured. Missing SMTP_USER or SMTP_PASSWORD. Skipping email send."
      );
      return {
        sent: false,
        message:
          "Email service not configured. Please set SMTP_USER and SMTP_PASSWORD in .env",
      };
    }

    const mailOptions = {
      from: `"e-Library log System" <${emailConfig.auth.user}>`,
      to: email,
      subject: "Your Library Student Assistant Account Credentials",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #003d82;">Welcome to the Library Management System</h2>
          <p>Dear ${name},</p>
          <p>Your student assistant account has been created successfully. Below are your login credentials:</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Temporary Password:</strong> <strong style="color: #dc3545;">${password}</strong></p>
          </div>
          <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 12px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0;"><strong>⚠️ Important:</strong> This is a temporary password. Please change it immediately after your first login for security purposes.</p>
          </div>
          <p><strong>Steps to change your password:</strong></p>
          <ol>
            <li>Log in using the temporary password above</li>
            <li>Navigate to your account settings</li>
            <li>Click on "Change Password"</li>
            <li>Enter your new secure password (8-12 characters)</li>
          </ol>
          <p>If you have any questions, please contact your administrator.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      `,
      text: `
        Welcome to the e-Library Log System
        
        Dear ${name},
        
        Your student assistant account has been created successfully. Below are your login credentials:
        
        Email: ${email}
        Temporary Password: ${password}
        
        ⚠️ IMPORTANT: This is a temporary password. Please change it immediately after your first login for security purposes.
        
        Steps to change your password:
        1. Log in using the temporary password above
        2. Navigate to your account settings
        3. Click on "Change Password"
        4. Enter your new secure password (8-12 characters)
        
        If you have any questions, please contact your administrator.
      `,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log("Email sent:", info.messageId);
      return { sent: true, messageId: info.messageId };
    } catch (error) {
      console.error("Error sending email:", error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send shift exchange notification
   */
  static async sendShiftExchangeNotification(
    recipientEmail,
    requesterName,
    shiftDate,
    reason = null
  ) {
    const transporter = getTransporter();
    const emailConfig = getEmailConfig();

    if (!transporter) {
      console.warn("Email service not configured. Skipping email send.");
      return { sent: false, message: "Email service not configured" };
    }

    const mailOptions = {
      from: `"e-Library Log System" <${emailConfig.auth.user}>`,
      to: recipientEmail,
      subject: "New Shift Exchange Request",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #003d82;">New Shift Exchange Request</h2>
          <p>Hello,</p>
          <p><strong>${requesterName}</strong> has requested a shift exchange.</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Shift Date:</strong> ${new Date(
              shiftDate
            ).toLocaleDateString()}</p>
            ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
          </div>
          <p>Please log in to your dashboard to view and respond to this request.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      `,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      return { sent: true, messageId: info.messageId };
    } catch (error) {
      console.error("Error sending shift exchange notification:", error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send shift exchange acceptance notification
   */
  static async sendShiftExchangeAccepted(requesterEmail, accepterName) {
    const transporter = getTransporter();
    const emailConfig = getEmailConfig();

    if (!transporter) {
      console.warn("Email service not configured. Skipping email send.");
      return { sent: false, message: "Email service not configured" };
    }

    const mailOptions = {
      from: `"e-Library Log System" <${emailConfig.auth.user}>`,
      to: requesterEmail,
      subject: "Shift Exchange Accepted",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #28a745;">Shift Exchange Accepted</h2>
          <p>Great news! Your shift exchange request has been accepted by <strong>${accepterName}</strong>.</p>
          <p>The shift has been transferred and updated in your schedule.</p>
          <p>Please log in to your dashboard to view your updated schedule.</p>
        </div>
      `,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      return { sent: true, messageId: info.messageId };
    } catch (error) {
      console.error("Error sending acceptance notification:", error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send password reset code
   */
  static async sendPasswordResetCode(email, name, code) {
    const transporter = getTransporter();
    const emailConfig = getEmailConfig();

    if (!transporter) {
      console.warn("Email service not configured. Skipping password reset email.");
      return {
        sent: false,
        message: "Email service not configured. Please set SMTP credentials.",
      };
    }

    const mailOptions = {
      from: `"e-Library Log System" <${emailConfig.auth.user}>`,
      to: email,
      subject: "Password Reset Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #003d82;">Password Reset Requested</h2>
          <p>Hello ${name || "there"},</p>
          <p>We received a request to reset your password. Use the code below within the next 15 minutes:</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0; text-align: center;">
            <p style="font-size: 28px; letter-spacing: 6px; margin: 0;"><strong>${code}</strong></p>
          </div>
          <p>If you did not request this, you can safely ignore this email.</p>
          <p style="color: #666; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      `,
      text: `
        Password Reset Requested

        Hello ${name || "there"},

        We received a request to reset your password. Use this code within 15 minutes: ${code}

        If you did not request this, you can ignore this email.
      `,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      return { sent: true, messageId: info.messageId };
    } catch (error) {
      console.error("Error sending password reset email:", error);
      return { sent: false, error: error.message };
    }
  }

    /**
   * Send password changed confirmation email
   */
  /**
 * Send password changed confirmation email
 */
static async sendPasswordChangedConfirmation(email, name) {
  const transporter = getTransporter();
  const emailConfig = getEmailConfig();

  if (!transporter) {
    console.warn("Email service not configured. Skipping confirmation email.");
    return { sent: false };
  }

  const mailOptions = {
    from: `"e-Library Log System" <${emailConfig.auth.user}>`,
    to: email,
    subject: "Your Password Has Been Successfully Changed",
    html: `
      <div style="font-family: Arial; max-width: 600px; margin: auto;">
        <h2 style="color: #003d82;">Password Updated</h2>
        <p>Hello ${name || ""},</p>
        <p>This email confirms that your password was successfully changed.</p>
        <p>If this was not you, please reset your password immediately.</p>
        <br/>
        <p>Thank you,<br/>e-Library Log System</p>
      </div>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log("Password changed email sent:", info.messageId);
    return { sent: true };
  } catch (error) {
    console.error("Error sending confirmation email:", error);
    return { sent: false, error: error.message };
  }
}

}

module.exports = EmailService;
