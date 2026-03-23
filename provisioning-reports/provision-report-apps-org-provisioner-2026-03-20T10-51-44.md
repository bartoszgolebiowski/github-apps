# GitHub Provisioning Debug Report

**Generated:** 2026-03-20T10:51:44.591Z
**Total Execution Time:** 3.56s

## 📊 Summary

| Metric | Value |
|--------|-------|
| Organization | apps-org-provisioner |
| Repositories Configured | 1 |
| Repositories Created | 1 |
| Teams Created | 1 |
| Team Members Added | 1 |
| Total Members Processed | 1 |
| API Calls Made | 7 |
| Errors Encountered | 0 |
| Success Rate | 100.0% |

## ⚙️ Configuration

```yaml
organization: apps-org-provisioner
repositories:
  - name: api-service
    private: true
    members: 1
      - bartoszgolebiowski
```

## 🔍 Pre-flight Checks

### Repository Name Availability
| Repository | Status | Action |
|------------|--------|--------|
| api-service | ✅ New | Created new repository |

### Team Name Availability
| Team | Status | Action |
|------|--------|--------|
| api-service-team | ✅ New | Created new team |

### Email-to-Username Mapping
- **Members with username:** 1
- **Members with email (mapping stub):** 0

## 📦 Repositories

### ✅ 🆕 api-service
- **Description:** Backend API service
- **Private:** true
- **Auto Init:** true
- **Pre-existed:** No (created)
- **URL:** https://github.com/apps-org-provisioner/api-service
- **ID:** 1187106315
- **Team:** 🆕 api-service-team (ID: 16743333, Slug: api-service-team, Pre-existed: No)
- **Members:** 1
  - ✓ bartoszgolebiowski

## 📡 API Calls Timeline

| Timestamp | Method | Path | Status | Response Time |
|-----------|--------|------|--------|---------------|
| 2026-03-20T10:51:41.604Z | GET | /repos/apps-org-provisioner/api-service | ⚠️ 404 | 238ms |
| 2026-03-20T10:51:41.983Z | GET | /orgs/apps-org-provisioner/teams/api-service-team | ⚠️ 404 | 374ms |
| 2026-03-20T10:51:43.269Z | POST | /orgs/apps-org-provisioner/repos | ✅ 201 | 1284ms |
| 2026-03-20T10:51:43.615Z | POST | /orgs/apps-org-provisioner/teams | ✅ 201 | 346ms |
| 2026-03-20T10:51:43.842Z | GET | /orgs/apps-org-provisioner/members/bartoszgolebiowski | ✅ 204 | 226ms |
| 2026-03-20T10:51:44.211Z | PUT | /orgs/apps-org-provisioner/teams/api-service-team/memberships/bartoszgolebiowski | ✅ 200 | 367ms |
| 2026-03-20T10:51:44.589Z | PUT | /orgs/apps-org-provisioner/teams/api-service-team/repos/apps-org-provisioner/api-service | ✅ 204 | 377ms |

**Total API Calls:** 7

## 📋 Execution Log

| Time | Level | Message | Details |
|------|-------|---------|----------|
| 0.00s | INFO | Provisioning script started | - |
| 0.00s | DEBUG | Loading configuration from: C:\Users\golebiowskib\OneDrive - TRANSITION TECHNOLOGIES PSC S.A\Desktop\coding\github-apps\resources\repositories\provisioning-config.yaml | - |
| 0.01s | SUCCESS | Configuration loaded successfully | {"org":"apps-org-provisioner","repos":1} |
| 0.01s | DEBUG | Initializing GitHub App | {"appId":"31390","installationId":"117721057"} |
| 0.01s | SUCCESS | GitHub App initialized | - |
| 0.01s | DEBUG | Creating provisioning service | {"apiUrl":"https://api.github.com","requestTimeout |
| 0.01s | INFO | Starting provisioning process | - |
| 0.01s | INFO | Starting provisioning for organization: apps-org-provisioner | - |
| 0.01s | DEBUG | Found 1 repositories to provision | - |
| 0.01s | INFO | Processing repository: api-service | - |
| 0.01s | DEBUG | Running pre-flight checks | {"repoName":"api-service"} |
| 0.01s | DEBUG | Checking repository name availability | {"repoName":"api-service"} |
| 0.01s | DEBUG | Minting new installation token | - |
| 0.33s | SUCCESS | Installation token minted | {"expiresAt":"2026-03-20T11:51:42Z"} |
| 0.33s | DEBUG | API GET request | {"path":"/repos/apps-org-provisioner/api-service", |
| 0.57s | DEBUG | API request failed | {"method":"GET","path":"/repos/apps-org-provisione |
| 0.57s | ERROR | API request error | {"method":"GET","path":"/repos/apps-org-provisione |
| 0.57s | DEBUG | Repository check: NOT FOUND | {"org":"apps-org-provisioner","repoName":"api-serv |
| 0.57s | DEBUG | Repository name is available | {"repoName":"api-service"} |
| 0.57s | DEBUG | Checking team name availability | {"teamName":"api-service-team"} |
| 0.57s | DEBUG | API GET request | {"path":"/orgs/apps-org-provisioner/teams/api-serv |
| 0.95s | DEBUG | API request failed | {"method":"GET","path":"/orgs/apps-org-provisioner |
| 0.95s | ERROR | API request error | {"method":"GET","path":"/orgs/apps-org-provisioner |
| 0.95s | DEBUG | Team check: NOT FOUND | {"org":"apps-org-provisioner","teamName":"api-serv |
| 0.95s | DEBUG | Team name is available | {"teamName":"api-service-team"} |
| 0.95s | DEBUG | Validating member identifiers | {"memberCount":1} |
| 0.95s | DEBUG | Member has username | {"username":"bartoszgolebiowski"} |
| 0.95s | INFO | Member validation completed | {"valid":1,"emailStubs":0} |
| 0.95s | DEBUG | Creating repository with config | {"name":"api-service","private":true} |
| 0.95s | DEBUG | API POST request | {"path":"/orgs/apps-org-provisioner/repos","bodySi |
| 2.23s | DEBUG | API request successful | {"method":"POST","path":"/orgs/apps-org-provisione |
| 2.23s | SUCCESS | Repository created: api-service | {"url":"https://github.com/apps-org-provisioner/ap |
| 2.23s | DEBUG | Creating team | {"teamName":"api-service-team","org":"apps-org-pro |
| 2.23s | DEBUG | API POST request | {"path":"/orgs/apps-org-provisioner/teams","bodySi |
| 2.58s | DEBUG | API request successful | {"method":"POST","path":"/orgs/apps-org-provisione |
| 2.58s | SUCCESS | Team created: api-service-team | {"id":16743333,"slug":"api-service-team"} |
| 2.58s | INFO | Processing 1 members for repository | {"repoName":"api-service"} |
| 2.58s | DEBUG | Processing member | {"username":"bartoszgolebiowski","teamName":"api-s |
| 2.58s | DEBUG | Checking organization membership | {"username":"bartoszgolebiowski","org":"apps-org-p |
| 2.58s | DEBUG | API GET request | {"path":"/orgs/apps-org-provisioner/members/bartos |
| 2.81s | DEBUG | API request successful | {"method":"GET","path":"/orgs/apps-org-provisioner |
| 2.81s | DEBUG | User already in organization | {"username":"bartoszgolebiowski","org":"apps-org-p |
| 2.81s | DEBUG | Adding member to team | {"username":"bartoszgolebiowski","teamName":"api-s |
| 2.81s | DEBUG | API PUT request | {"path":"/orgs/apps-org-provisioner/teams/api-serv |
| 3.18s | DEBUG | API request successful | {"method":"PUT","path":"/orgs/apps-org-provisioner |
| 3.18s | SUCCESS | Member added to team | {"username":"bartoszgolebiowski","team":"api-servi |
| 3.18s | DEBUG | Granting team access to repository | {"teamSlug":"api-service-team","repo":"api-service |
| 3.18s | DEBUG | API PUT request | {"path":"/orgs/apps-org-provisioner/teams/api-serv |
| 3.56s | DEBUG | API request successful | {"method":"PUT","path":"/orgs/apps-org-provisioner |
| 3.56s | SUCCESS | Team granted access to repository | {"team":"api-service-team","repo":"api-service"} |
| ... | ... | ... (2 more entries) | ... |

## ⏱️ Performance Metrics

- **Total Execution Time:** 3.56s
- **API Calls:** 7
- **Average Response Time:** 459ms
- **Logs Generated:** 52
- **Errors Logged:** 0

## 🖥️ Environment

```
Node Version: v25.8.1
Platform: win32
Config File: C:\Users\golebiowskib\OneDrive - TRANSITION TECHNOLOGIES PSC S.A\Desktop\coding\github-apps\resources\repositories\provisioning-config.yaml
GitHub App ID: 31390...
GitHub API URL: https://api.github.com
```

## 💡 Recommendations

✅ All operations completed successfully!

