const validTypes = [
  "SHIFT",
  "SCHEDULE",
  "EXCHANGE",
  "DISRUPTION",
  "SYSTEM",
  "LEAVE_REQUEST",
];

module.exports = (req, res, next) => {
  const { title, message, type } = req.body;

  if (!title || typeof title !== "string" || title.trim() === "") {
    return res
      .status(400)
      .json({ error: "Title is required and must be a non-empty string." });
  }

  if (!message || typeof message !== "string" || message.trim() === "") {
    return res
      .status(400)
      .json({ error: "Message is required and must be a non-empty string." });
  }

  if (!type || !validTypes.includes(type)) {
    return res
      .status(400)
      .json({ error: `Type must be one of: ${validTypes.join(", ")}` });
  }

  next(); // Proceed to controller
};
