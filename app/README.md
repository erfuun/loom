# Loom workspace

Use Node 24 LTS or 26 LTS, npm, Git, GitHub CLI, a running Docker daemon and Chromium.
From the repository root run `npm ci`, `npm ci --prefix app` and `npm ci --prefix examples/studio`.
Install browsers with `npx playwright install chromium firefox webkit`. The root
`npm run verify` command runs the production bundles and requires Docker.
Use `npm run e2e --prefix app` for a browser-only development check. Review
`app/test-results/ux/evidence.json` for the browser versions, bundle hashes,
pending feedback times and before and after captures for each journey.
Run `npm run workspace` and `npm run tracker` in separate terminals. Open
http://127.0.0.1:14310 for Loom and http://127.0.0.1:14311 for Thread.
Use a trusted local machine. There is no public multi-user server login.

The AI projects tab shares state with the root Loom CLI. Use the root
`npm run workspace` command to start the dashboard. The controller now
imports the engine and needs the root dependencies. Select a project to
read the next action, proposed design directions (with sandboxed visual
mockups in desktop and mobile frames, a raw wireframe toggle, and
localized interface copy), rendered Markdown scope documents, live
workflow role statuses (done, running, failed, interrupted, or pending in
pipeline order), full structured repair items (redacted without 500-char
truncation), and run history (with collapsible repair issue lists). Use Linked issue to connect an existing
change. Open Linked AI projects from the change to return to that project.
The issue's checks and approvals remain independent.

In Thread, select **In review** to find the keyboard navigation issue.
Status counts cover all matches. Load more retrieves the next 100.
Select Board to group issues by status. Press Enter on a card to inspect it
and Escape to return. The list uses the same search and selection.
Run `npm run sample` from the repository root for the disposable 36-issue
board at http://127.0.0.1:14312. Its changes last until the process stops. Typing a new search clears the status
selection. Save view stores the search text, or the status text when search is empty.
In Loom, select a stage to read its events or prerequisites. After a local
`npm run rehearsal`, Checks on issue 42 includes a separate comparison from
`test-results/rehearsal/checks.json`. It has no effect on release eligibility.
Select issue 42 and edit the outcome. The draft indicator confirms that
the draft is stored in the current tab. Only submission sends it to the workspace.

Use the language switcher in the header or a dialog. See the
[Persian and English guide](../docs/reference/persian.md) for CLI flags,
Tehran time, search behavior and regional requirements.

Start with [the rehearsal](../docs/tutorials/rehearsal.md). See
[commands and API](../docs/reference/workspace.md), [private GitHub setup](../docs/how-to/github.md),
[workflow design](../docs/explanation/decisions.md) and [recovery](RUNBOOK.md).

GET /api/session establishes the local cookie. Read GET /api/token and send the
returned csrf value in X-CSRF-Token with the matching Origin on writes.
GET /api/changes lists issues. PUT /api/changes/0-42/scope with If-Match equal
to the current version, a unique Idempotency-Key and the five text fields
outcome, exclusions, criteria, docs and rollback. A stale version returns 409.
Use synthetic content only in rehearsals. Local issue 42 deliberately fails the
privacy test on its first candidate. Never publish the broken revision.

Run `npm run verify` at the root, `npm run e2e --prefix app` for browser tests and
`npm run rehearsal` for Docker checks and rollback. See [contribution rules](../CONTRIBUTING.md).
No hosted deployment or GitHub write is required to use the local examples.
