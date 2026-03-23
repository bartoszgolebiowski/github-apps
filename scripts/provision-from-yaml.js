#!/usr/bin/env node

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const yaml = require('yaml');
const { App } = require('@octokit/app');

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node provision-from-yaml.js <path-to-provisioning-config.yaml>');
  process.exit(1);
}

const configPath = path.resolve(args[0]);

// Execution logger for detailed tracking
class ExecutionLogger {
  constructor() {
    this.logs = [];
    this.startTime = Date.now();
    this.apiCalls = [];
    this.errors = [];
    this.metrics = {};
  }

  log(level, message, data = null) {
    const timestamp = new Date().toISOString();
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(2);
    const logEntry = {
      timestamp,
      elapsed: `${elapsed}s`,
      level,
      message,
      data
    };
    this.logs.push(logEntry);
    
    const prefix = {
      INFO: 'ℹ️',
      SUCCESS: '✓',
      WARN: '⚠️',
      ERROR: '❌',
      DEBUG: '🔍'
    }[level] || '•';
    
    console.log(`[${elapsed}s] ${prefix} ${message}${data ? ` | ${JSON.stringify(data)}` : ''}`);
  }

  trackApiCall(method, path, status, responseTime, body = null) {
    const call = {
      timestamp: new Date().toISOString(),
      method,
      path,
      status,
      responseTime: `${responseTime}ms`,
      bodySize: body ? JSON.stringify(body).length : 0
    };
    this.apiCalls.push(call);
  }

  trackMetric(name, value) {
    if (!this.metrics[name]) {
      this.metrics[name] = [];
    }
    this.metrics[name].push({
      timestamp: new Date().toISOString(),
      value
    });
  }

  trackError(context, error) {
    this.errors.push({
      timestamp: new Date().toISOString(),
      context,
      message: error.message,
      status: error.status,
      details: error.details
    });
  }

  getExecutionTime() {
    return (Date.now() - this.startTime) / 1000;
  }

  generateMarkdownReport(config, results) {
    const executionTime = this.getExecutionTime();
    const timestamp = new Date().toISOString();
    
    let report = '# GitHub Provisioning Debug Report\n\n';
    report += `**Generated:** ${timestamp}\n`;
    report += `**Total Execution Time:** ${executionTime.toFixed(2)}s\n\n`;

    // Summary Section
    report += '## 📊 Summary\n\n';
    report += '| Metric | Value |\n';
    report += '|--------|-------|\n';
    report += `| Organization | ${config.organization} |\n`;
    report += `| Repositories Configured | ${config.repositories?.length || 0} |\n`;
    report += `| Repositories Created | ${results.repositories.filter(r => r.success).length} |\n`;
    report += `| Teams Created | ${results.teams.filter(t => t.success).length} |\n`;
    report += `| Team Members Added | ${results.teamMembers.filter(m => m.success).length} |\n`;
    report += `| Total Members Processed | ${results.teamMembers.length} |\n`;
    report += `| API Calls Made | ${this.apiCalls.length} |\n`;
    report += `| Errors Encountered | ${this.errors.length} |\n`;
    report += `| Success Rate | ${results.teamMembers.length > 0 ? ((results.teamMembers.filter(m => m.success).length / results.teamMembers.length) * 100).toFixed(1) : 'N/A'}% |\n\n`;

    // Configuration Details
    report += '## ⚙️ Configuration\n\n';
    report += '```yaml\n';
    report += `organization: ${config.organization}\n`;
    report += `repositories:\n`;
    config.repositories?.forEach(repo => {
      report += `  - name: ${repo.name}\n`;
      report += `    private: ${repo.private !== false}\n`;
      report += `    members: ${repo.members?.length || 0}\n`;
      if (repo.members) {
        repo.members.forEach(member => {
          if (member.username) {
            report += `      - ${member.username}\n`;
          } else if (member.email) {
            report += `      - ${member.email} (email - requires mapping)\n`;
          }
        });
      }
    });
    report += '```\n\n';

    // Pre-flight Checks Summary
    report += '## 🔍 Pre-flight Checks\n\n';
    report += '### Repository Name Availability\n';
    report += '| Repository | Status | Action |\n';
    report += '|------------|--------|--------|\n';
    config.repositories?.forEach((repo, idx) => {
      const result = results.repositories[idx];
      const preExistIcon = result?.preExisted ? '♻️ Existed' : '✅ New';
      report += `| ${repo.name} | ${preExistIcon} | ${result?.preExisted ? 'Reused existing repository' : 'Created new repository'} |\n`;
    });

    report += '\n### Team Name Availability\n';
    report += '| Team | Status | Action |\n';
    report += '|------|--------|--------|\n';
    config.repositories?.forEach((repo, idx) => {
      const teamResult = results.teams[idx];
      const teamPreExistIcon = teamResult?.preExisted ? '♻️ Existed' : '✅ New';
      report += `| ${repo.name}-team | ${teamPreExistIcon} | ${teamResult?.preExisted ? 'Reused existing team' : 'Created new team'} |\n`;
    });

    report += '\n### Email-to-Username Mapping\n';
    let emailMappingStats = { withUsername: 0, withEmail: 0 };
    config.repositories?.forEach(repo => {
      repo.members?.forEach(member => {
        if (member.username) {
          emailMappingStats.withUsername++;
        } else if (member.email) {
          emailMappingStats.withEmail++;
        }
      });
    });
    report += `- **Members with username:** ${emailMappingStats.withUsername}\n`;
    report += `- **Members with email (mapping stub):** ${emailMappingStats.withEmail}\n`;
    if (emailMappingStats.withEmail > 0) {
      report += `\n⚠️ **Note:** ${emailMappingStats.withEmail} member(s) provided email addresses. Email-to-username mapping is currently a stub (placeholder). In production, integrate your email mapping service in the \`#mapEmailToUsername()\` method.\n`;
    }
    report += '\n';


    // Repositories Section
    report += '## 📦 Repositories\n\n';
    config.repositories?.forEach((repo, idx) => {
      const result = results.repositories[idx];
      const status = result?.success ? '✅' : '❌';
      const preExistIcon = result?.preExisted ? '♻️' : '🆕';
      report += `### ${status} ${preExistIcon} ${repo.name}\n`;
      report += `- **Description:** ${repo.description || 'N/A'}\n`;
      report += `- **Private:** ${repo.private !== false}\n`;
      report += `- **Auto Init:** ${repo.autoInit !== false}\n`;
      report += `- **Pre-existed:** ${result?.preExisted ? 'Yes (reused)' : 'No (created)'}\n`;
      if (result?.url) {
        report += `- **URL:** ${result.url}\n`;
      }
      if (result?.id) {
        report += `- **ID:** ${result.id}\n`;
      }
      
      // Team info for this repo
      const teamName = `${repo.name}-team`;
      const teamResult = results.teams.find(t => t.name === teamName);
      if (teamResult) {
        const teamPreExistIcon = teamResult.preExisted ? '♻️' : '🆕';
        report += `- **Team:** ${teamPreExistIcon} ${teamName} (ID: ${teamResult.id}, Slug: ${teamResult.slug}, Pre-existed: ${teamResult.preExisted ? 'Yes' : 'No'})\n`;
      }
      
      // Members for this repo
      const repoMembers = results.teamMembers.filter(m => m.team === teamName);
      report += `- **Members:** ${repoMembers.length}\n`;
      repoMembers.forEach(member => {
        const icon = member.success ? '✓' : '✗';
        report += `  - ${icon} ${member.username || member.member}${member.error ? ` (${member.error})` : ''}\n`;
      });
      report += '\n';
    });

    // API Calls Timeline
    report += '## 📡 API Calls Timeline\n\n';
    report += '| Timestamp | Method | Path | Status | Response Time |\n';
    report += '|-----------|--------|------|--------|---------------|\n';
    this.apiCalls.forEach(call => {
      const statusIcon = call.status >= 200 && call.status < 300 ? '✅' : call.status === 404 ? '⚠️' : '❌';
      report += `| ${call.timestamp} | ${call.method} | ${call.path} | ${statusIcon} ${call.status} | ${call.responseTime} |\n`;
    });
    report += `\n**Total API Calls:** ${this.apiCalls.length}\n\n`;

    // Execution Log
    report += '## 📋 Execution Log\n\n';
    report += '| Time | Level | Message | Details |\n';
    report += '|------|-------|---------|----------|\n';
    this.logs.slice(0, 50).forEach(log => {
      const details = log.data ? JSON.stringify(log.data).substring(0, 50) : '-';
      report += `| ${log.elapsed} | ${log.level} | ${log.message} | ${details} |\n`;
    });
    if (this.logs.length > 50) {
      report += `| ... | ... | ... (${this.logs.length - 50} more entries) | ... |\n`;
    }
    report += '\n';

    // Errors Section
    if (this.errors.length > 0) {
      report += '## ⚠️ Errors\n\n';
      this.errors.forEach((error, idx) => {
        report += `### Error ${idx + 1}\n`;
        report += `- **Context:** ${error.context}\n`;
        report += `- **Message:** ${error.message}\n`;
        report += `- **Status:** ${error.status || 'N/A'}\n`;
        report += `- **Timestamp:** ${error.timestamp}\n`;
        if (error.details) {
          report += `- **Details:** \`\`\`json\n${JSON.stringify(error.details, null, 2)}\n\`\`\`\n`;
        }
        report += '\n';
      });
    }

    // Performance Metrics
    report += '## ⏱️ Performance Metrics\n\n';
    report += `- **Total Execution Time:** ${executionTime.toFixed(2)}s\n`;
    report += `- **API Calls:** ${this.apiCalls.length}\n`;
    report += `- **Average Response Time:** ${(this.apiCalls.reduce((sum, c) => sum + parseInt(c.responseTime), 0) / this.apiCalls.length || 0).toFixed(0)}ms\n`;
    report += `- **Logs Generated:** ${this.logs.length}\n`;
    report += `- **Errors Logged:** ${this.errors.length}\n\n`;

    // Environment Info
    report += '## 🖥️ Environment\n\n';
    report += '```\n';
    report += `Node Version: ${process.version}\n`;
    report += `Platform: ${process.platform}\n`;
    report += `Config File: ${configPath}\n`;
    report += `GitHub App ID: ${process.env.GITHUB_APP_ID?.substring(0, 5)}...\n`;
    report += `GitHub API URL: ${process.env.GITHUB_API_URL || 'https://api.github.com'}\n`;
    report += '```\n\n';

    // Recommendations
    report += '## 💡 Recommendations\n\n';
    if (this.errors.length === 0) {
      report += '✅ All operations completed successfully!\n\n';
    } else {
      report += `⚠️ ${this.errors.length} error(s) encountered during provisioning. Review error details above.\n`;
      report += '- Check GitHub organization settings\n';
      report += '- Verify GitHub App permissions\n';
      report += '- Review member usernames for typos\n\n';
    }

    return report;
  }
}

class ProvisioningService {
  constructor({ logger, tokenManager, apiUrl, requestTimeoutMs, execLogger }) {
    this.logger = logger;
    this.tokenManager = tokenManager;
    this.apiUrl = apiUrl;
    this.requestTimeoutMs = requestTimeoutMs;
    this.execLogger = execLogger;
  }

  async provision(config) {
    const org = config.organization;
    if (!org) {
      throw new Error('Missing required field: organization');
    }

    this.execLogger.log('INFO', `Starting provisioning for organization: ${org}`);
    console.log(`\n📦 Provisioning organization: ${org}\n`);

    const results = {
      organization: org,
      repositories: [],
      teams: [],
      teamMembers: [],
      errors: []
    };

    if (!config.repositories || !Array.isArray(config.repositories)) {
      throw new Error('Missing required field: repositories (array)');
    }

    this.execLogger.log('DEBUG', `Found ${config.repositories.length} repositories to provision`);

    for (const repoConfig of config.repositories) {
      try {
        this.execLogger.log('INFO', `Processing repository: ${repoConfig.name}`);
        console.log(`\n🔄 Processing repository: ${repoConfig.name}`);

        // PRE-FLIGHT CHECKS
        console.log(`  ⚙️  Running pre-flight checks...`);
        this.execLogger.log('DEBUG', `Running pre-flight checks`, { repoName: repoConfig.name });

        // Check 1: Verify repo name is not already taken
        console.log(`    → Checking if repository name is available...`);
        this.execLogger.log('DEBUG', `Checking repository name availability`, { repoName: repoConfig.name });
        const repoExists = await this.#checkRepositoryExists(org, repoConfig.name);
        if (repoExists) {
          this.execLogger.log('WARN', `Repository already exists`, { repoName: repoConfig.name });
          console.log(`    ⚠️  Repository already exists, will be reused`);
        } else {
          this.execLogger.log('DEBUG', `Repository name is available`, { repoName: repoConfig.name });
          console.log(`    ✓ Repository name is available`);
        }

        // Check 2: Verify team name is not already taken
        const teamName = `${repoConfig.name}-team`;
        console.log(`    → Checking if team name is available...`);
        this.execLogger.log('DEBUG', `Checking team name availability`, { teamName });
        const teamExists = await this.#checkTeamExists(org, teamName);
        if (teamExists) {
          this.execLogger.log('WARN', `Team already exists`, { teamName });
          console.log(`    ⚠️  Team already exists, will be reused`);
        } else {
          this.execLogger.log('DEBUG', `Team name is available`, { teamName });
          console.log(`    ✓ Team name is available`);
        }

        // Check 3: Validate email-to-username mapping for all members
        console.log(`    → Validating member identifiers...`);
        this.execLogger.log('DEBUG', `Validating member identifiers`, { memberCount: repoConfig.members?.length || 0 });
        const memberValidation = { valid: 0, emailStubs: 0 };
        if (repoConfig.members && Array.isArray(repoConfig.members)) {
          for (const member of repoConfig.members) {
            if (member.email && !member.username) {
              const mappedUsername = await this.#mapEmailToUsername(member.email);
              if (mappedUsername === member.email) {
                this.execLogger.log('WARN', `Email-to-username mapping unavailable (stub)`, { email: member.email });
                console.log(`      ⚠️  Email mapping stub: ${member.email} (requires production mapping service)`);
                memberValidation.emailStubs++;
              } else {
                this.execLogger.log('DEBUG', `Email mapped to username`, { email: member.email, username: mappedUsername });
                memberValidation.valid++;
              }
            } else if (member.username) {
              this.execLogger.log('DEBUG', `Member has username`, { username: member.username });
              memberValidation.valid++;
            }
          }
        }
        this.execLogger.log('INFO', `Member validation completed`, memberValidation);
        console.log(`    ✓ Member validation: ${memberValidation.valid} valid, ${memberValidation.emailStubs} emails (stub)`);
        
        console.log(`  ✓ Pre-flight checks completed\n`);

        // 1. Create repository
        console.log(`  → Creating repository...`);
        this.execLogger.log('DEBUG', `Creating repository with config`, { name: repoConfig.name, private: repoConfig.private });
        const repo = await this.#createRepository(org, repoConfig);
        results.repositories.push({
          name: repoConfig.name,
          success: true,
          url: repo.html_url,
          id: repo.id,
          preExisted: repoExists
        });
        this.execLogger.log('SUCCESS', `Repository created: ${repoConfig.name}`, { url: repo.html_url, id: repo.id });
        console.log(`  ✓ Repository created: ${repo.html_url}`);

        // 2. Create team
        console.log(`  → Creating team: ${teamName}`);
        this.execLogger.log('DEBUG', `Creating team`, { teamName, org });
        const team = await this.#createTeam(org, teamName, repoConfig);
        results.teams.push({
          name: teamName,
          success: true,
          id: team.id,
          slug: team.slug,
          preExisted: teamExists
        });
        this.execLogger.log('SUCCESS', `Team created: ${teamName}`, { id: team.id, slug: team.slug });
        console.log(`  ✓ Team created: ${teamName}`);

        // 3. Ensure members are in organization, then add to team
        if (repoConfig.members && Array.isArray(repoConfig.members)) {
          console.log(`  → Processing ${repoConfig.members.length} member(s)...`);
          this.execLogger.log('INFO', `Processing ${repoConfig.members.length} members for repository`, { repoName: repoConfig.name });
          
          for (const member of repoConfig.members) {
            try {
              const username = await this.#resolveUsername(member);
              this.execLogger.log('DEBUG', `Processing member`, { username, teamName });
              
              // Check if user is already in organization
              this.execLogger.log('DEBUG', `Checking organization membership`, { username, org });
              const isOrgMember = await this.#isOrganizationMember(org, username);
              
              if (!isOrgMember) {
                console.log(`    → Inviting ${username} to organization...`);
                this.execLogger.log('DEBUG', `User not in organization, sending invitation`, { username, org });
                await this.#inviteToOrganization(org, username, member.role || 'member');
                this.execLogger.log('SUCCESS', `User invited to organization`, { username, org });
                console.log(`    ✓ Invited ${username} to organization`);
              } else {
                this.execLogger.log('DEBUG', `User already in organization`, { username, org });
                console.log(`    ✓ ${username} is already in organization`);
              }
              
              // Add to team
              this.execLogger.log('DEBUG', `Adding member to team`, { username, teamName });
              await this.#addTeamMember(org, team.slug, username);
              results.teamMembers.push({
                team: teamName,
                username,
                success: true
              });
              this.execLogger.log('SUCCESS', `Member added to team`, { username, team: teamName });
              console.log(`    ✓ Added ${username} to team`);
            } catch (error) {
              results.teamMembers.push({
                team: teamName,
                member: member.username || member.email,
                success: false,
                error: error.message
              });
              this.execLogger.trackError(`member-processing`, error);
              this.execLogger.log('ERROR', `Failed to process ${member.username || member.email}`, { error: error.message });
              console.log(`    ✗ Failed to process ${member.username || member.email}: ${error.message}`);
            }
          }
        }

        // 4. Grant team access to repository
        console.log(`  → Granting team access to repository...`);
        this.execLogger.log('DEBUG', `Granting team access to repository`, { teamSlug: team.slug, repo: repoConfig.name });
        await this.#addTeamToRepository(org, team.slug, repoConfig.name);
        this.execLogger.log('SUCCESS', `Team granted access to repository`, { team: team.slug, repo: repoConfig.name });
        console.log(`  ✓ Team has access to repository`);
      } catch (error) {
        results.errors.push({
          repository: repoConfig.name,
          error: error.message
        });
        this.execLogger.trackError(`repository-provisioning`, error);
        this.execLogger.log('ERROR', `Repository provisioning failed: ${repoConfig.name}`, { error: error.message });
        console.error(`  ✗ Error: ${error.message}`);
      }
    }

    const repoSuccess = results.repositories.filter(r => r.success).length;
    const teamSuccess = results.teams.filter(t => t.success).length;
    const memberSuccess = results.teamMembers.filter(m => m.success).length;
    
    this.execLogger.trackMetric('repositories_created', repoSuccess);
    this.execLogger.trackMetric('teams_created', teamSuccess);
    this.execLogger.trackMetric('members_added', memberSuccess);

    console.log('\n' + '='.repeat(80));
    console.log('📊 Provisioning Summary');
    console.log('='.repeat(80));
    console.log(`Repositories created: ${repoSuccess}/${results.repositories.length}`);
    console.log(`Teams created: ${teamSuccess}/${results.teams.length}`);
    console.log(`Team members added: ${memberSuccess}/${results.teamMembers.length}`);
    console.log(`Total errors: ${results.errors.length}`);

    if (results.errors.length > 0) {
      console.log('\n⚠️  Errors encountered:');
      results.errors.forEach(err => {
        console.log(`  - ${err.repository}: ${err.error}`);
      });
    }

    this.execLogger.log('INFO', 'Provisioning completed', { 
      repositories: repoSuccess, 
      teams: teamSuccess, 
      members: memberSuccess, 
      errors: results.errors.length 
    });

    return results;
  }

  async #resolveUsername(member) {
    if (member.username) {
      return member.username;
    }

    if (member.email) {
      // GitHub doesn't have a /users/by-email endpoint
      // You would need to use GitHub CLI or the web UI to find username by email
      throw new Error(`Cannot resolve email to username: ${member.email}. Please provide username instead.`);
    }

    throw new Error('Member must have username or email');
  }

  async #checkRepositoryExists(org, repoName) {
    try {
      const response = await this.#request(`/repos/${org}/${repoName}`, { method: 'GET' });
      this.execLogger.log('DEBUG', `Repository check: FOUND`, { org, repoName });
      return true;
    } catch (error) {
      if (error.status === 404) {
        this.execLogger.log('DEBUG', `Repository check: NOT FOUND`, { org, repoName });
        return false;
      }
      this.execLogger.log('ERROR', `Repository check failed`, { org, repoName, error: error.message });
      throw error;
    }
  }

  async #checkTeamExists(org, teamName) {
    try {
      const response = await this.#request(`/orgs/${org}/teams/${teamName}`, { method: 'GET' });
      this.execLogger.log('DEBUG', `Team check: FOUND`, { org, teamName });
      return true;
    } catch (error) {
      if (error.status === 404) {
        this.execLogger.log('DEBUG', `Team check: NOT FOUND`, { org, teamName });
        return false;
      }
      this.execLogger.log('ERROR', `Team check failed`, { org, teamName, error: error.message });
      throw error;
    }
  }

  async #mapEmailToUsername(email) {
    // PLACEHOLDER: Stub for email-to-username mapping
    // In production, this would integrate with an email mapping service
    // For now, it logs and returns the email unchanged
    this.execLogger.log('WARN', `Email-to-username mapping stub called (production service not implemented)`, { email });
    this.execLogger.log('DEBUG', `This is a placeholder. In production, integrate your email mapping service here`, { email });
    
    // Return the email unchanged (stub behavior)
    // Production implementation would call a service to resolve email to GitHub username
    return email;
  }

  async #createRepository(org, repoConfig) {
    try {
      const response = await this.#request(`/orgs/${org}/repos`, {
        method: 'POST',
        body: {
          name: repoConfig.name,
          description: repoConfig.description,
          private: repoConfig.private ?? true,
          auto_init: repoConfig.autoInit ?? true
        }
      });
      return response.data;
    } catch (error) {
      if (error.details?.status === 422 && error.details?.data?.errors?.[0]?.message?.includes('name already exists')) {
        console.log(`  ℹ️  Repository already exists, skipping creation`);
        // Fetch existing repo
        return this.#request(`/repos/${org}/${repoConfig.name}`, { method: 'GET' }).then(r => r.data);
      }
      throw error;
    }
  }

  async #createTeam(org, teamName, repoConfig) {
    try {
      const response = await this.#request(`/orgs/${org}/teams`, {
        method: 'POST',
        body: {
          name: teamName,
          description: repoConfig.description ? `Team for ${repoConfig.description}` : undefined,
          privacy: 'closed'
        }
      });
      return response.data;
    } catch (error) {
      if (error.details?.status === 422 && error.details?.data?.errors?.[0]?.message?.includes('name already exists')) {
        console.log(`  ℹ️  Team already exists, skipping creation`);
        // Fetch existing team
        return this.#request(`/orgs/${org}/teams/${teamName}`, { method: 'GET' }).then(r => r.data);
      }
      throw error;
    }
  }

  async #addTeamMember(org, teamSlug, username) {
    await this.#request(`/orgs/${org}/teams/${teamSlug}/memberships/${username}`, {
      method: 'PUT',
      body: {
        role: 'member'
      }
    });
  }

  async #isOrganizationMember(org, username) {
    try {
      await this.#request(`/orgs/${org}/members/${username}`, {
        method: 'GET'
      });
      return true;
    } catch (error) {
      if (error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  async #inviteToOrganization(org, username, role = 'member') {
    // Get user ID first
    const userResponse = await this.#request(`/users/${username}`, {
      method: 'GET'
    });
    
    const userId = userResponse.data.id;

    // Invite user to organization
    await this.#request(`/orgs/${org}/invitations`, {
      method: 'POST',
      body: {
        invitee_id: userId,
        role: role
      }
    });
  }

  async #addTeamToRepository(org, teamSlug, repoName) {
    await this.#request(`/orgs/${org}/teams/${teamSlug}/repos/${org}/${repoName}`, {
      method: 'PUT',
      body: {
        permission: 'push'
      }
    });
  }

  async #request(path, { method, body }) {
    const token = await this.tokenManager.getToken();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
    const startTime = Date.now();

    try {
      this.execLogger.log('DEBUG', `API ${method} request`, { path, bodySize: body ? JSON.stringify(body).length : 0 });
      
      const response = await fetch(`${this.apiUrl}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
          ...(body ? { 'content-type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });

      const responseTime = Date.now() - startTime;
      const contentType = response.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      this.execLogger.trackApiCall(method, path, response.status, responseTime, body);

      if (!response.ok) {
        const error = new Error(this.#extractErrorMessage(responseBody));
        error.status = response.status;
        error.details = { status: response.status, data: responseBody };
        this.execLogger.log('DEBUG', `API request failed`, { method, path, status: response.status, responseTime });
        throw error;
      }

      this.execLogger.log('DEBUG', `API request successful`, { method, path, status: response.status, responseTime });
      return {
        status: response.status,
        data: responseBody
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.execLogger.log('ERROR', `API request error`, { method, path, error: error.message, responseTime });
      
      if (error.name === 'AbortError') {
        throw new Error('GitHub API request timed out');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  #extractErrorMessage(responseBody) {
    if (responseBody && typeof responseBody === 'object') {
      if (typeof responseBody.message === 'string') {
        return responseBody.message;
      }
    }
    if (typeof responseBody === 'string' && responseBody.trim() !== '') {
      return responseBody;
    }
    return 'GitHub API request failed';
  }
}

async function main() {
  const execLogger = new ExecutionLogger();
  
  try {
    execLogger.log('INFO', 'Provisioning script started');
    
    if (!fs.existsSync(configPath)) {
      throw new Error(`Config file not found: ${configPath}`);
    }

    execLogger.log('DEBUG', `Loading configuration from: ${configPath}`);
    console.log(`📄 Loading configuration from: ${configPath}`);
    const fileContent = fs.readFileSync(configPath, 'utf8');
    const config = yaml.parse(fileContent);
    execLogger.log('SUCCESS', 'Configuration loaded successfully', { org: config.organization, repos: config.repositories?.length });

    const appId = process.env.GITHUB_APP_ID;
    const keyPath = process.env.GITHUB_PRIVATE_KEY_PATH;
    const installationId = process.env.GITHUB_INSTALLATION_ID;

    if (!appId || !keyPath || !installationId) {
      throw new Error('Missing required env vars: GITHUB_APP_ID, GITHUB_PRIVATE_KEY_PATH, GITHUB_INSTALLATION_ID');
    }

    execLogger.log('DEBUG', 'Initializing GitHub App', { appId: appId.substring(0, 5), installationId });
    const app = new App({
      appId,
      privateKey: fs.readFileSync(keyPath, 'utf8')
    });
    execLogger.log('SUCCESS', 'GitHub App initialized');

    // Create a simple token manager with logging
    const tokenManager = {
      token: null,
      lastRefresh: null,
      async getToken() {
        if (!this.token) {
          execLogger.log('DEBUG', 'Minting new installation token');
          const response = await app.octokit.request(
            'POST /app/installations/{installation_id}/access_tokens',
            { installation_id: parseInt(installationId) }
          );
          this.token = response.data.token;
          this.lastRefresh = new Date().toISOString();
          execLogger.log('SUCCESS', 'Installation token minted', { expiresAt: response.data.expires_at });
        }
        return this.token;
      }
    };

    const apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com';
    const requestTimeoutMs = parseInt(process.env.GITHUB_REQUEST_TIMEOUT_MS) || 15000;

    execLogger.log('DEBUG', 'Creating provisioning service', { apiUrl, requestTimeoutMs });
    const service = new ProvisioningService({
      logger: console,
      tokenManager,
      apiUrl,
      requestTimeoutMs,
      execLogger
    });

    execLogger.log('INFO', 'Starting provisioning process');
    const results = await service.provision(config);

    // Generate markdown report
    execLogger.log('INFO', 'Generating debug report');
    const report = execLogger.generateMarkdownReport(config, results);
    
    // Save report to file
    const reportDir = 'provisioning-reports';
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
      execLogger.log('DEBUG', `Created report directory: ${reportDir}`);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
    const reportPath = path.join(reportDir, `provision-report-${config.organization}-${timestamp}.md`);
    fs.writeFileSync(reportPath, report, 'utf8');
    
    execLogger.log('SUCCESS', `Debug report generated`, { path: reportPath });
    console.log(`\n📄 Debug report saved to: ${reportPath}`);
    console.log('='.repeat(80));

    process.exit(results.errors.length > 0 ? 1 : 0);
  } catch (error) {
    execLogger.trackError('main', error);
    execLogger.log('ERROR', 'Fatal error during provisioning', { error: error.message });
    console.error('❌ Error:', error.message);
    
    // Save error report even on failure
    try {
      const reportDir = 'provisioning-reports';
      if (!fs.existsSync(reportDir)) {
        fs.mkdirSync(reportDir, { recursive: true });
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
      const reportPath = path.join(reportDir, `provision-report-ERROR-${timestamp}.md`);
      
      let errorReport = '# Provisioning Error Report\n\n';
      errorReport += `**Error:** ${error.message}\n`;
      errorReport += `**Timestamp:** ${new Date().toISOString()}\n`;
      errorReport += `**Stack:**\n\`\`\`\n${error.stack}\n\`\`\`\n\n`;
      errorReport += '## Execution Logs\n\n';
      errorReport += '| Time | Level | Message |\n';
      errorReport += '|------|-------|----------|\n';
      execLogger.logs.forEach(log => {
        errorReport += `| ${log.elapsed} | ${log.level} | ${log.message} |\n`;
      });
      
      fs.writeFileSync(reportPath, errorReport, 'utf8');
      console.log(`\n📄 Error report saved to: ${reportPath}`);
    } catch (reportError) {
      console.error('Failed to save error report:', reportError.message);
    }
    
    process.exit(1);
  }
}

main();
