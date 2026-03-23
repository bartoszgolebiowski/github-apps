const fs = require("fs");
const { App } = require("@octokit/app");

class InstallationTokenManager {
  constructor({ logger, appId, installationId, privateKeyPath, refreshIntervalMs }) {
    this.logger = logger;
    this.installationId = installationId;
    this.refreshIntervalMs = refreshIntervalMs;
    this.refreshTimer = null;
    this.currentToken = null;
    this.expiresAt = null;
    this.refreshInFlight = null;

    this.app = new App({
      appId,
      privateKey: fs.readFileSync(privateKeyPath, "utf8")
    });
  }

  async start() {
    await this.refreshToken();
    this.refreshTimer = setInterval(async () => {
      try {
        await this.refreshToken();
      } catch (error) {
        this.logger.error(
          { err: error, installationId: this.installationId },
          "Periodic installation token refresh failed"
        );
      }
    }, this.refreshIntervalMs);

    if (typeof this.refreshTimer.unref === "function") {
      this.refreshTimer.unref();
    }
  }

  stop() {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  async getToken() {
    if (!this.currentToken) {
      await this.refreshToken();
    }

    return this.currentToken;
  }

  async forceRefresh() {
    await this.refreshToken({ force: true });
    return this.currentToken;
  }

  async refreshToken({ force = false } = {}) {
    if (this.refreshInFlight && !force) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = this.#mintInstallationToken()
      .then(({ token, expiresAt }) => {
        this.currentToken = token;
        this.expiresAt = expiresAt;
        this.logger.info(
          {
            installationId: this.installationId,
            expiresAt: this.expiresAt
          },
          "Installation token refreshed"
        );
      })
      .finally(() => {
        this.refreshInFlight = null;
      });

    return this.refreshInFlight;
  }

  async #mintInstallationToken() {
    const response = await this.app.octokit.request(
      "POST /app/installations/{installation_id}/access_tokens",
      {
        installation_id: this.installationId,
        headers: {
          "x-github-api-version": "2022-11-28"
        }
      }
    );

    return {
      token: response.data.token,
      expiresAt: response.data.expires_at
    };
  }
}

module.exports = {
  InstallationTokenManager
};
