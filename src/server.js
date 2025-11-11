//server.js
require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");

// Import routes
const authRoutes = require("./api/v1/routes/authRoutes");
const shiftRoutes = require("./api/v1/routes/shiftRoutes");
const shiftExchangeRoutes = require("./api/v1/routes/shiftExchangeRoutes");
const reportDisruptionRoutes = require("./api/v1/routes/reportDisruptionRoutes");
const locationRoutes = require("./api/v1/routes/locationRoutes");
const scheduleRoutes = require("./api/v1/routes/scheduleRoutes");
const attendanceRoutes = require("./api/v1/routes/attendanceRoutes");
const leaveRequestRoute = require("./api/v1/routes/leaveRequestRoute");
const studentAssistantRoute = require("./api/v1/routes/studentAssistantRoute");
const monthlyReportRoutes = require("./api/v1/routes/monthlyReportRoutes");
const notificationRoutes = require("./api/v1/routes/notificationRoute");

// Error handler
const errorHandler = require("./utils/errorHandler");

const app = express();

// CORS middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
  ];

  if (origin && allowedOrigins.includes(origin)) {
    res.header("Access-Control-Allow-Origin", origin);
  } else if (origin && origin.includes("localhost")) {
    // Allow any localhost port for development
    res.header("Access-Control-Allow-Origin", origin);
  }

  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );
  res.header("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Middleware
app.use(express.json());
app.use(bodyParser.json());

// Register v1 API routes (CommonJS)
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/shifts", shiftRoutes);
app.use("/api/v1/shift-exchanges", shiftExchangeRoutes);
app.use("/api/v1/report-disruption", reportDisruptionRoutes);
app.use("/api/v1/location", locationRoutes);
app.use("/api/v1/schedule", scheduleRoutes);
app.use("/api/v1/attendances", attendanceRoutes);
app.use("/api/v1/leave-requests", leaveRequestRoute);
app.use("/api/v1/student-assistants", studentAssistantRoute);
app.use("/api/v1/monthly-reports", monthlyReportRoutes);
app.use("/api/v1/notification", notificationRoutes);

// Default route
app.get("/", (req, res) => {
  res.json({ success: true, message: "eLibrary backend running" });
});

// Global error handler
app.use(errorHandler);

// Start server
const port = process.env.PORT || 3100;
const server = app.listen(port, () => {
  console.log(`✅ Server running on http://localhost:${port}`);
  console.log(`✅ CORS enabled for http://localhost:5173`);
});

//Code for initializing a socket
const io = require("./socket").init(server);
io.on("connection", (socket) => {
  console.log("User connected!");
});
