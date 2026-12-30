# Workspace command reference

Run these from the root with the console running.

| Command | Effect |
| --- | --- |
| npm run workspace | Start the local console on 14310 |
| npm run tracker | Start the independent reference service on 14311 |
| npm run sync:thread -- ID | Mirror a Loom project's stage, criteria and repair rounds into Thread (`--watch` to keep syncing) |
| node app/cli.ts list | List tracked changes |
| node app/cli.ts show 0-42 | Inspect the current version, diff and evidence |
| node app/cli.ts check 0-42 | Start checks for an implementing change |
| node app/cli.ts job KEY | Read status and result |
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

## AI projects

Start with `npm run workspace` from the repository root. Open
[AI projects](http://127.0.0.1:14310/#projects). For example, create
`library-desk` with the brief “Let staff reserve a study room and prevent
overlapping reservations.” Use synthetic data.

1. Choose editor handoff for local work. Continue run creates the current
   tasks. Read each prompt, supply a JSON answer in the stated schema and
   continue. You can also save answer.json in the CLI job folder and resume.
   A handoff does not launch a model. Registry checks still contact npm.
   Live projects show configured role destinations before each run. Confirm
   only when those providers may receive project context and use account
   credits. Browser consent covers the current version and run only.
2. Answer questions together. Compare design directions, read specifications,
   technical contracts, risks and journeys. Submit a revision to reopen
   discovery. Approve with an owner alias only after checking the current ID.
   Approval and starting the next run are separate steps.
3. Follow worker activity, repair attempts and blockers. A run can pause
   for another handoff. Refresh or reopen the project after a restart.
   Resuming reuses completed jobs. If a provider was interrupted, check
   its own usage before authorizing another call.
4. Inspect reviews (`quality` / `audit`), checks, per-case retries and archived
   screenshots (partial captures and review verdicts remain visible even when a
   run stops at `blocked`). Export writes
   to a new export-RELEASE directory inside the project. Local deployment
   requires Docker, a verified release and a free port. Stop or roll back
   from Local delivery. Provide an operator and incident reason for rollback.
5. Link a tracked change by its local ID. The link only affects navigation.
   Scripted examples remain labeled and cannot run workers or approve scope.
   Use Repository changes for the separate PR, review and merge controls.
   `Run checks` verifies either the built-in Thread reference layout or generic
   repositories containing `package.json`, `package-lock.json`, and `Dockerfile`
   (running `tests/journey.json` when present for browser and accessibility checks).
   Repositories without either layout return `EXTERNAL_REPO_UNSUPPORTED_USE_AI_PROJECTS`.
   No GitHub write, publication or production rollout follows an AI run.

The browser uses the existing session, same-origin and CSRF requirements.
GET /api/ai returns the local project index. GET /api/ai/ID returns the
current version, run status, worker events, scope and evidence summary.
GET /api/ai/ID/task?key=KEY reads only pending tasks and
GET /api/ai/ID/capture?key=KEY reads hash-checked archived PNGs.
POST /api/ai/ID/create takes idea and provider. Other POST actions under
that path's project ID require the current version. Link takes issue,
answer takes answer, approve takes owner and review, handoff takes key and
a JSON answer string. Run takes consent equal to version for live calls.
Export, deploy, stop and rollback require confirm equal to version. Deploy
also needs release and port. Rollback requires operator and reason.
Poll the detail endpoint while running. A busy or stale operation returns
409. Missing consent returns 403 and invalid task answers return 422.

Run `npm run sync:thread -- <project-id> --watch` while `npm run tracker` is running
to mirror a Loom project's stage, acceptance criteria (`AC-N`), and audit repair rounds
from `.loom/<project-id>/` into Thread's Kanban board without modifying `app/reference/`.
Acceptance cards use the project prefix and AC number as identity. Changing the
scenario updates the title in place. When a revised scope drops a criterion, its
card moves to Done. A failed build stays unresolved even after passing code
reviews. Watch mode observes state, events and issue links, retries failed syncs
and avoids overlapping requests. It posts changed workflow notes even when
status stays the same. Pass `--url` to override
`http://127.0.0.1:14311` or `--user` to select a Thread member. Both Loom (`14310`) and
Thread (`14311`) auto-refresh visible tabs so CLI updates appear without reloading.

Run `npm run dashboard:test` for a synthetic Chromium handoff with a real
build, repair, local deployments and recovery. The two containers use the
same verified image. See test-results/dashboard/latest.json for the evidence
directory. The separate issue rehearsal covers different revisions. The
full `npm run verify` gate also covers project creation, issue navigation
and handoff recovery in both languages and all three browser engines at
375, 768 and 1440 pixels. Inspect app/test-results/ux/evidence.json.
