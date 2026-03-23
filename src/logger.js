const pino = require("pino");

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.Authorization",
      "req.headers.x-session-id",
      "res.headers.authorization",
      "authorization",
      "token",
      "access_token",
      "refresh_token"
    ],
    censor: "[REDACTED]"
  }
});

module.exports = {
  logger
};
