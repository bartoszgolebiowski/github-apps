require("dotenv").config();

const express = require("express");
const pinoHttp = require("pino-http");

const { loadConfig } = require("./config");
const { GitHubRequestError, GitHubOrganizationService } = require("./github-organization-service");
const { logger } = require("./logger");
const { InstallationTokenManager } = require("./token-manager");

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Invalid field: ${fieldName}`);
  }
}

function assertUserList(users, fieldName) {
  if (!Array.isArray(users) || users.length === 0) {
    throw new Error(`Invalid field: ${fieldName}`);
  }

  users.forEach((user, index) => {
    if (!user || typeof user !== "object") {
      throw new Error(`Invalid item at ${fieldName}[${index}]`);
    }

    assertNonEmptyString(user.username, `${fieldName}[${index}].username`);
  });
}

function validateProvisioningPayload(body) {
  if (!body || typeof body !== "object") {
    throw new Error("Request body is required");
  }

  if (!body.repo || typeof body.repo !== "object") {
    throw new Error("Invalid field: repo");
  }

  assertNonEmptyString(body.repo.name, "repo.name");

  if (body.orgMembers !== undefined) {
    assertUserList(body.orgMembers, "orgMembers");
  }

  if (body.repoCollaborators !== undefined) {
    assertUserList(body.repoCollaborators, "repoCollaborators");
  }
}

async function startServer() {
  const config = loadConfig();

  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === "/health"
      }
    })
  );

  const tokenManager = new InstallationTokenManager({
    logger,
    appId: config.github.appId,
    installationId: config.github.installationId,
    privateKeyPath: config.github.privateKeyPath,
    refreshIntervalMs: config.github.tokenRefreshIntervalMs
  });
  const githubService = new GitHubOrganizationService({
    logger,
    tokenManager,
    apiUrl: config.github.apiUrl,
    requestTimeoutMs: config.github.requestTimeoutMs
  });

  await tokenManager.start();

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "github-apps-org-provisioner",
      mode: "m2m",
      tokenRefreshIntervalMinutes: config.github.tokenRefreshIntervalMs / 60000
    });
  });

  app.post("/api/organizations/:org/invitations/bulk", async (req, res, next) => {
    try {
      assertUserList(req.body?.users, "users");
      const result = await githubService.inviteOrganizationUsers(req.params.org, req.body.users);
      res.status(result.summary.failureCount > 0 ? 207 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/organizations/:org/repos", async (req, res, next) => {
    try {
      if (!req.body || typeof req.body !== "object") {
        throw new Error("Request body is required");
      }

      assertNonEmptyString(req.body.name, "name");
      const repository = await githubService.createOrganizationRepository(req.params.org, req.body);
      res.status(201).json(repository);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/organizations/:org/repos/:repo/collaborators/bulk", async (req, res, next) => {
    try {
      assertUserList(req.body?.users, "users");
      const result = await githubService.addRepositoryCollaborators(
        req.params.org,
        req.params.repo,
        req.body.users
      );
      res.status(result.summary.failureCount > 0 ? 207 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/provisioning/repository", async (req, res, next) => {
    try {
      validateProvisioningPayload(req.body);
      const result = await githubService.provisionRepositoryFlow(req.body);
      const hasFailures =
        result.invitations.summary.failureCount > 0 || result.collaborators.summary.failureCount > 0;
      res.status(hasFailures ? 207 : 201).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use((err, req, res, _next) => {
    if (err instanceof GitHubRequestError) {
      req.log.warn({ err, details: err.details }, "GitHub request failed");
      res.status(err.status).json({
        error: err.code,
        message: err.message,
        details: err.details
      });
      return;
    }

    if (
      err instanceof Error &&
      (err.message.startsWith("Invalid field:") || err.message.startsWith("Invalid item at"))
    ) {
      res.status(400).json({
        error: "validation_error",
        message: err.message
      });
      return;
    }

    if (err instanceof Error && err.message === "Request body is required") {
      res.status(400).json({
        error: "validation_error",
        message: err.message
      });
      return;
    }

    req.log.error({ err }, "Unhandled error");
    res.status(500).json({
      error: "internal_server_error",
      message: "Unexpected server error"
    });
  });

  const server = app.listen(config.port, () => {
    logger.info(
      {
        port: config.port,
        githubApiUrl: config.github.apiUrl,
        installationId: config.github.installationId
      },
      "Provisioner started"
    );
  });

  const shutdown = () => {
    logger.info("Shutting down gateway");
    tokenManager.stop();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer().catch((error) => {
  logger.error({ err: error }, "Failed to start server");
  process.exit(1);
});
