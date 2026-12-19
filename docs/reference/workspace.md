# Workspace command reference

Run these from the root with the console running.

| Command | Effect |
| --- | --- |
| npm run workspace | Start the local console on 14310 |
| npm run tracker | Start the independent reference service on 14311 |
| node app/cli.mjs list | List tracked changes |
| node app/cli.mjs show 0-42 | Inspect the current version, diff and evidence |
| node app/cli.mjs check 0-42 | Start checks for an implementing change |
| node app/cli.mjs job KEY | Read status and result |
| npm run quality | Check framework formatting and lint |
| npm run verify | Check the full local project |
| npm run rehearsal | Run container and rollback scenarios |

Use PORT to override a service port, LOOM_HOME for console state, DB_PATH for
tracker storage and CHROMIUM for the browser executable. Never store secrets here.

GET /api/repos lists configured repositories. GET /api/repos/:id/issues?cursor=1
returns rows and next. POST /api/repos/:id/import accepts an issue number.
GET /api/changes/:id includes events. Commands accept If-Match and Idempotency-Key.
POST /api/changes/:id/preview creates a one-use confirmation for a named action
and payload. Send its key as X-Confirmation within 60 seconds. A 202 response
identifies the job to poll at GET /api/jobs/:key. A stale version returns 409.
