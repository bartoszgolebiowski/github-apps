class GitHubRequestError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = "GitHubRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function summarizeResults(results) {
  const successCount = results.filter((item) => item.success).length;
  return {
    totalCount: results.length,
    successCount,
    failureCount: results.length - successCount
  };
}

class GitHubOrganizationService {
  constructor({ logger, tokenManager, apiUrl, requestTimeoutMs }) {
    this.logger = logger;
    this.tokenManager = tokenManager;
    this.apiUrl = apiUrl;
    this.requestTimeoutMs = requestTimeoutMs;
  }

  async inviteOrganizationUsers(org, users) {
    const results = [];
    for (const user of users) {
      try {
        const invitation = await this.#inviteOrganizationUser(org, user);
        results.push({
          username: user.username,
          success: true,
          invitationId: invitation.data.id,
          role: invitation.data.role,
          status: invitation.status
        });
      } catch (error) {
        results.push(this.#toFailure(user.username, error));
      }
    }

    return {
      org,
      results,
      summary: summarizeResults(results)
    };
  }

  async createOrganizationRepository(org, repository) {
    const response = await this.#request(`/orgs/${org}/repos`, {
      method: "POST",
      body: {
        name: repository.name,
        description: repository.description,
        homepage: repository.homepage,
        private: repository.private ?? true,
        visibility: repository.visibility,
        has_issues: repository.hasIssues,
        has_projects: repository.hasProjects,
        has_wiki: repository.hasWiki,
        auto_init: repository.autoInit
      }
    });

    return response.data;
  }

  async addRepositoryCollaborators(owner, repo, users) {
    const results = [];
    for (const user of users) {
      try {
        const collaborator = await this.#request(
          `/repos/${owner}/${repo}/collaborators/${user.username}`,
          {
            method: "PUT",
            body: {
              permission: user.permission || "push"
            }
          }
        );

        results.push({
          username: user.username,
          success: true,
          permission: user.permission || "push",
          invited: collaborator.status === 201,
          status: collaborator.status
        });
      } catch (error) {
        results.push(this.#toFailure(user.username, error));
      }
    }

    return {
      owner,
      repo,
      results,
      summary: summarizeResults(results)
    };
  }

  async provisionRepositoryFlow(payload) {
    const org = payload.org;
    if (typeof org !== "string" || org.trim() === "") {
      throw new Error("Invalid field: org");
    }

    const invitations = payload.orgMembers?.length
      ? await this.inviteOrganizationUsers(org, payload.orgMembers)
      : { org, results: [], summary: summarizeResults([]) };

    const repository = await this.createOrganizationRepository(org, payload.repo);

    const collaborators = payload.repoCollaborators?.length
      ? await this.addRepositoryCollaborators(org, repository.name, payload.repoCollaborators)
      : { owner: org, repo: repository.name, results: [], summary: summarizeResults([]) };

    return {
      org,
      repository,
      invitations,
      collaborators
    };
  }

  async #inviteOrganizationUser(org, user) {
    const githubUser = await this.#request(`/users/${user.username}`, {
      method: "GET"
    });

    return this.#request(`/orgs/${org}/invitations`, {
      method: "POST",
      body: {
        invitee_id: githubUser.data.id,
        role: user.role || "direct_member"
      }
    });
  }

  async #request(path, { method, body, retryOnUnauthorized = true }) {
    try {
      const token = await this.tokenManager.getToken();
      return await this.#executeRequest(path, { method, body, token });
    } catch (error) {
      if (!(error instanceof GitHubRequestError) || error.status !== 401 || !retryOnUnauthorized) {
        throw error;
      }

      this.logger.warn({ path }, "GitHub returned 401, forcing installation token refresh");
      const refreshedToken = await this.tokenManager.forceRefresh();
      return this.#executeRequest(path, {
        method,
        body,
        token: refreshedToken
      });
    }
  }

  async #executeRequest(path, { method, body, token }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);

    try {
      const response = await fetch(`${this.apiUrl}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
          ...(body ? { "content-type": "application/json" } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });

      const contentType = response.headers.get("content-type") || "";
      const responseBody = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        throw new GitHubRequestError({
          status: response.status,
          code: "github_api_error",
          message: this.#extractErrorMessage(responseBody),
          details: responseBody
        });
      }

      return {
        status: response.status,
        data: responseBody
      };
    } catch (error) {
      if (error instanceof GitHubRequestError) {
        throw error;
      }

      if (error.name === "AbortError") {
        throw new GitHubRequestError({
          status: 504,
          code: "github_timeout",
          message: "GitHub API request timed out",
          details: { path }
        });
      }

      throw new GitHubRequestError({
        status: 502,
        code: "github_request_failed",
        message: "Failed to communicate with GitHub API",
        details: { path, reason: error.message }
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  #extractErrorMessage(responseBody) {
    if (responseBody && typeof responseBody === "object") {
      if (typeof responseBody.message === "string") {
        return responseBody.message;
      }
    }

    if (typeof responseBody === "string" && responseBody.trim() !== "") {
      return responseBody;
    }

    return "GitHub API request failed";
  }

  #toFailure(username, error) {
    if (error instanceof GitHubRequestError) {
      return {
        username,
        success: false,
        status: error.status,
        message: error.message,
        details: error.details
      };
    }

    return {
      username,
      success: false,
      status: 500,
      message: error.message || "Unexpected error"
    };
  }
}

module.exports = {
  GitHubOrganizationService,
  GitHubRequestError
};