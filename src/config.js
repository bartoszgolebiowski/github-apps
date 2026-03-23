const path = require("path");

function getRequiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseNumber(value, fallback) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid numeric value: ${value}`);
  }

  return parsed;
}

function normalizeBaseUrl(url) {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

function loadConfig() {
  const tokenRefreshIntervalMinutes = parseNumber(
    process.env.TOKEN_REFRESH_INTERVAL_MINUTES,
    5
  );

  const keyPath = getRequiredEnv("GITHUB_PRIVATE_KEY_PATH");

  return {
    env: process.env.NODE_ENV || "development",
    port: parseNumber(process.env.PORT, 3001),
    github: {
      appId: getRequiredEnv("GITHUB_APP_ID"),
      installationId: parseNumber(getRequiredEnv("GITHUB_INSTALLATION_ID")),
      privateKeyPath: path.isAbsolute(keyPath)
        ? keyPath
        : path.resolve(process.cwd(), keyPath),
      tokenRefreshIntervalMs: tokenRefreshIntervalMinutes * 60 * 1000,
      apiUrl: normalizeBaseUrl(process.env.GITHUB_API_URL || "https://api.github.com"),
      requestTimeoutMs: parseNumber(process.env.GITHUB_REQUEST_TIMEOUT_MS, 15000)
    }
  };
}

module.exports = {
  loadConfig
};
