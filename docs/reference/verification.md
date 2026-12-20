# How Loom verifies a change

Install the dependencies from the root README and start Docker. Run `npm run verify`
from the repository root. The same command runs on the CI runner. Missing browsers,
nonzero exits, type errors, lint warnings, incomplete matrices and serious axe findings
block verification. Local verification exercises no GitHub writes. npm fetches package
metadata and advisory data. The candidate builds without network access.

## Generated services

The approved lead contract binds each journey to a numbered acceptance criterion.
Define an actor, starting state, array read endpoint, stable key, changed
field and old and new values. Provide preparation controls, the write endpoint
and method, submit control, failure selector and a bilingual outcome identifying
the selected record. Put its stable ID in `data-loom-key` on the preparation or
submit control. Use an empty `effects` list for a single field update.

### Related records

A single submission can create, change and delete multiple records. The booking
example changes the selected slot's availability and creates a reservation.
Its extra assertion in the reviewed journey looks like this.

```json
{
  "read": "/api/reservations",
  "key": "slot",
  "record": "$selected",
  "field": "state",
  "from": "$absent",
  "to": "booked"
}
```

Use one effect per field. The record can be a literal ID or `$selected`.
Use `$absent` as the old value for an insert or as the new value for deletion.
For a child with a database-assigned ID, use `$new` as the record and assert
that its foreign key becomes `$selected`. This requires exactly one new row
on that read endpoint. Each endpoint returns an array with unique stable keys.
The engine compares by key, so reordering alone cannot pass as an update.
An injected failed write must leave every read unchanged. Retry must satisfy
the full set of effects with no unrelated changes. Reload must preserve all
results.

### Multiple submits in one journey

Use the initial submit fields for the first write. Put the remaining writes in
the ordered `subsequent` array. Use an empty array for one submit. Each entry
supplies its own preparation steps, submit control, method, write URL, read URL,
expected transition, related effects, error control and bilingual outcome.
Set `selection` to `same` to require the preceding record ID or `choose` for a new
selection. Every read endpoint must be available before the first submit.

For example, the showcase reserves a slot and then confirms that reservation.
It keeps the browser, cookies and database alive between submits. Each submit
must fail safely under a simulated outage and succeed on a keyboard retry.
An unrelated write, a lost earlier update, missing evidence or a changed
selection blocks the journey. The final reload checks every read endpoint.
Inspect `release.browser[].submissions` in the generated evidence for the
ordered attempts and paired captures. The fixture in `engine/fixture.ts`
contains the complete example.

The controller checks static import boundaries and cycles, injects strict TypeScript
settings and runs the Node test entry, Vite production build and browser verification.
Keep validation in contracts/, React and Mantine in web/ and Hono in server/.
Use explicit relative paths including file extensions. A missing or stale manifest
needs a new reviewed candidate. Retain the last verified image while migrating.

Run `npm run showcase` to test generation without an AI account. Inspect the lesson
directory printed by that command. Each scenario has 18 cells across Chromium,
Firefox and WebKit at 375, 768 and 1440 CSS pixels in Persian and English. A first
render is recorded separately. The controller compares paired captures and checks
prior accepted captures when the reviewed design matches. Review scope changes
with the owner before implementing a new design. Never overwrite a reference to
resolve an unexpected difference.

## Loom and Thread

The shared HTTP adapter uses Hono. Thread validates request and response shapes
with Zod, commits activity and issue writes together and replays keyed requests
from SQLite. The React shells share Mantine form controls and language switching.
The browser controllers, localized rendering, workflow coordinator, workspace
service, HTTP controllers and SQLite store use strict TypeScript. The integrations, CLIs, build scripts and tests also use TypeScript.
Use the root npm scripts, or change direct Node invocations from `.mjs` to
`.ts`. Rebuild older local candidate checkouts against the new manifest before
promotion. Existing SQLite data and release images are unchanged. The standalone Studio exercise remains a compatibility
fixture.

The browser suite exercises isolated synthetic workspaces. The matrix covers Thread
comment drafts and Loom scope submission through approval. Both retry after a
controlled failure and must survive a reload. Additional Chromium scenarios cover
board navigation, concurrent edits, saved views and worktrees. The local rehearsal
seeds a temporary Git repository, demonstrates an owner filter defect, verifies
the repair and checks data across release changes. Inspect `test-results/rehearsal/checks.json`
and `app/test-results/ux/evidence.json`. Keep local traces and screenshots private.
The fixture identities are for local use only. A successful run cannot grant scope
approval, independent review, publication or deployment permission.
