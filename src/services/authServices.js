const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const { jwtSecret, jwtExpiresIn } = require("../config");
const EmailService = require("./emailService");

const prisma = new PrismaClient();

const tokenBlacklist = new Set();

async function findUserByEmail(email) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      administrator: true,
      studentAssistant: true,
    },
  });

  if (!user) return null;

  let id, role, name;
  let campus = "Unknown";

  if (user.role === "ADMIN") {
    if (!user.administrator) return null;
    id = user.administrator.admin_id;
    name = user.administrator.name;
    role = "admin";
    campus = user.administrator.campus || "Unknown";
  } else if (user.role === "STUDENT_ASSISTANT") {
    if (!user.studentAssistant) return null;
    id = user.studentAssistant.stud_Assistance_id;
    name = user.studentAssistant.name;
    role = "assistant";
    campus = user.studentAssistant.campus || "Unknown";
  } else {
    return null;
  }

  return {
    id,
    email: user.email,
    passwordHash: user.password,
    role,
    name,
    campus,
  };
}

/**
 * Authenticate user and issue JWT
 */
async function login({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) return null;

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return null;

  const payload = { sub: user.id, email: user.email, role: user.role };
  const token = jwt.sign(payload, jwtSecret, { expiresIn: jwtExpiresIn });

  // user.id from findUserByEmail is already the role-specific ID (admin_id or stud_Assistance_id)
  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      campus: user.campus,
      name: user.name,
    },
  };
}

function logout(token) {
  if (!token) return false;
  tokenBlacklist.add(token);
  return true;
}

function isBlacklisted(token) {
  return tokenBlacklist.has(token);
}

function verifyToken(token) {
  if (!token) throw new Error("No token provided");
  if (isBlacklisted(token)) {
    const err = new Error("Token is revoked");
    err.status = 401;
    throw err;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    return decoded;
  } catch (e) {
    e.status = 401;
    throw e;
  }
}

/**
 * Update user password
 * userId is the role-specific ID (admin_id or stud_Assistance_id)
 * role is 'admin' or 'assistant'
 */
async function updatePassword(userId, role, currentPassword, newPassword) {
  let user;

  if (role === "admin") {
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: userId },
      include: { user: true },
    });
    if (!admin || !admin.user) {
      throw new Error("User not found");
    }
    user = admin.user;
  } else if (role === "assistant") {
    const assistant = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: userId },
      include: { user: true },
    });
    if (!assistant || !assistant.user) {
      throw new Error("User not found");
    }
    user = assistant.user;
  } else {
    throw new Error("Invalid role");
  }

  // Verify current password
  const match = await bcrypt.compare(currentPassword, user.password);
  if (!match) {
    throw new Error("Current password is incorrect");
  }

  // Hash new password
  const hashedPassword = await bcrypt.hash(newPassword, 12);

  // Update password
  await prisma.user.update({
    where: { user_id: user.user_id },
    data: { password: hashedPassword },
  });

  return { success: true, message: "Password updated successfully" };
}



async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      administrator: true,
      studentAssistant: true,
    },
  });

  if (!user || user.role !== "STUDENT_ASSISTANT") {
    // For security, don't reveal whether user exists
    return {
      success: true,
      message: "If an account exists for that email, a reset code has been sent.",
    };
  }

  const displayName =
    user.studentAssistant?.name ||
    user.administrator?.name ||
    user.email.split("@")[0];

  // Invalidate previous unused codes
  await prisma.passwordReset.updateMany({
    where: { user_id: user.user_id, used: false },
    data: { used: true, usedAt: new Date() },
  });

  const code = crypto.randomInt(100000, 1000000).toString();
  const hashedCode = await bcrypt.hash(code, 12);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.passwordReset.create({
    data: {
      user_id: user.user_id,
      codeHash: hashedCode,
      expiresAt,
    },
  });

  if (process.env.NODE_ENV !== "production") {
    console.log(`[PasswordReset] Code for ${email}: ${code}`);
  }

  await EmailService.sendPasswordResetCode(user.email, displayName, code);

  return {
    success: true,
    message: "If an account exists for that email, a reset code has been sent.",
  };
}

async function getValidResetRecord(userId) {
  const record = await prisma.passwordReset.findFirst({
    where: {
      user_id: userId,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  return record;
}

async function resetPasswordWithCode(email, code, newPassword) {
  if (!newPassword || newPassword.length < 8 || newPassword.length > 12) {
    throw new Error("New password must be between 8 and 12 characters");
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error("Invalid reset request");
  }

  const record = await getValidResetRecord(user.user_id);
  if (!record) {
    throw new Error("Reset code expired or invalid");
  }

  const match = await bcrypt.compare(code, record.codeHash);
  if (!match) {
    throw new Error("Reset code expired or invalid");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { user_id: user.user_id },
      data: { password: hashedPassword },
    }),
    prisma.passwordReset.update({
      where: { id: record.id },
      data: { used: true, usedAt: new Date() },
    }),
  ]);

  return { success: true, message: "Password reset successfully" };
}

module.exports = {
  login,
  logout,
  verifyToken,
  updatePassword,
  tokenBlacklist,
  requestPasswordReset,
  verifyResetCode,          // <-- add this
  resetPasswordWithCode,
};


// inside services/authServices.js (Prisma-based file you shared)
// ------------------------------------------------------------------
// VERIFY RESET CODE (validate but DO NOT consume/use the code yet)
async function verifyResetCode(email, code) {
  if (!email || !code) throw new Error("Email and code are required");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error("Invalid reset request");

  const record = await getValidResetRecord(user.user_id);
  if (!record) throw new Error("Reset code expired or invalid");

  const match = await bcrypt.compare(code, record.codeHash);
  if (!match) throw new Error("Reset code expired or invalid");

  // If we reach here, the code is valid
  return { success: true, message: "Code verified" };
}

