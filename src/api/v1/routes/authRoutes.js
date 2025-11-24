const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth');
const passwordController = require('../controllers/passwordController');
const authenticate = require('../middlewares/authenticate');

// Correct paths
const prisma = require('../../../config/prisma');

const EmailService = require('../../../services/emailService');

console.log("passwordController:", passwordController);

// LOGIN
router.post('/login', express.json(), authController.login);

// LOGOUT (token optional)
router.post('/logout', (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '') || null;

  if (token) {
    try {
      const authService = require('../../../services/authServices');
      const decoded = authService.verifyToken(token);

      req.user = { 
        id: decoded.sub, 
        email: decoded.email, 
        role: decoded.role 
      };
    } catch (err) {
      console.log('Logout: Invalid token, but allowing logout');
    }
  }

  authController.logout(req, res, next);
});

// VERIFY TOKEN
router.get('/verify', authenticate, authController.verify);

// UPDATE PASSWORD (Authenticated)
router.put('/update-password', authenticate, passwordController.updatePassword);

// PASSWORD RESET FLOW
router.post('/forgot-password', passwordController.requestPasswordReset);
router.post('/verify-reset-code', passwordController.verifyResetCode);
router.post('/forgot-password/reset', passwordController.resetPasswordWithCode);



// ⭐⭐⭐ FIXED RESEND CODE ROUTE (FINAL WORKING VERSION) ⭐⭐⭐
router.post("/resend-code", async (req, res) => {
  try {
    console.log("🔥 /resend-code called");

    const { email } = req.body;
    console.log("Email received:", email);

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    // Use the ONE prisma instance imported at the top
    // const prisma = require('../../../config/prisma');

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentAssistant: true,
      },
    });

    if (!user) {
      return res.json({
        success: true,
        message: "If your account exists, a code was resent.",
      });
    }

    const name = user.studentAssistant?.name || email.split("@")[0];

    // Invalidate previous codes
    await prisma.passwordReset.updateMany({
      where: { user_id: user.user_id, used: false },
      data: { used: true, usedAt: new Date() },
    });

    // Generate new code
    const rawCode = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedCode = await require("bcryptjs").hash(rawCode, 12);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // Save new reset code
    await prisma.passwordReset.create({
      data: {
        user_id: user.user_id,
        codeHash: hashedCode,
        expiresAt,
      },
    });

    // Send email
    const EmailService = require("../../../services/emailService");
    await EmailService.sendPasswordResetCode(email, name, rawCode);

    return res.json({
      success: true,
      message: "Reset code resent successfully",
    });

  } catch (error) {
    console.error("❌ Resend-code error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to resend code",
    });
  }
});


module.exports = router;
