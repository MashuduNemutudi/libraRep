const authService = require("./services/authServices");

let io;

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "http://localhost:3100",
];

const normalizeToken = (rawToken) => {
  if (!rawToken) return null;
  return rawToken.replace(/^Bearer\s+/i, "").trim();
};

module.exports = {
  init: (httpServer) => {
    io = require("socket.io")(httpServer, {
      cors: {
        origin: (origin, callback) => {
          if (!origin) return callback(null, true);
          if (
            allowedOrigins.includes(origin) ||
            origin.includes("localhost")
          ) {
            return callback(null, true);
          }
          return callback(new Error("Not allowed by CORS"));
        },
        credentials: true,
      },
    });

    io.use((socket, next) => {
      try {
        const headerToken =
          socket.handshake.headers?.authorization ||
          socket.handshake.auth?.token ||
          null;
        const token = normalizeToken(headerToken);

        if (!token) {
          socket.user = null;
          return next();
        }

        const decoded = authService.verifyToken(token);
        socket.user = {
          id: decoded.sub,
          email: decoded.email,
          role: decoded.role,
        };
        next();
      } catch (error) {
        console.warn("Socket auth failed:", error.message);
        next(new Error("Authentication error"));
      }
    });

    io.on("connection", (socket) => {
      const userRoom = socket.user?.id
        ? socket.user.id.toString()
        : null;

      if (userRoom) {
        socket.join(userRoom);
        socket.emit("socket:connected", {
          userId: socket.user.id,
          role: socket.user.role,
        });
        console.log(`🔌 Socket connected for user ${userRoom}`);
      } else {
        console.log(`🔌 Anonymous socket connected: ${socket.id}`);
      }

      socket.on("joinUser", (userId) => {
        if (!userId) return;
        socket.join(userId.toString());
      });

      socket.on("disconnect", () => {
        const label = userRoom || socket.id;
        console.log(`🕳️ Socket disconnected: ${label}`);
      });
    });

    return io;
  },
  getIO: () => {
    if (!io) {
      throw new Error("Socket.io not initialized");
    }
    return io;
  },
};
