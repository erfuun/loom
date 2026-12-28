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

### Conditional and parallel paths

For a linear journey, use `routes: []`. Existing journeys that omit this field
still run. For a decision, leave `subsequent` empty and supply 2 to 12 routes.
Each route has a unique lowercase slug in `name`, the same `field` on the
selected record and a distinct `equals` string. Values are compared exactly
after converting a persisted string, number or boolean to text. Missing fields,
unknown values and a decision that differs from the expected case fail the run.

1. Each case starts with a fresh database. Route `prepare` actions select
   initial data before the common preparation and first submit. The runner
   reads that submission's persisted record to check which path should run.
2. Supply either an empty `parallel` array or two independent submissions.
   Both must use `selection: "same"`, empty preparation arrays, distinct
   buttons, error and success controls, and separate write endpoints. Declare
   disjoint effects. The runner holds both browser requests at the network
   boundary before letting either complete. This tests overlapping browser
   requests. It does not require simultaneous SQLite transactions.
3. Supply one or more ordered submissions in `finish`. Its first submit must
   remain hidden or disabled until both parallel operations succeed. Each
   completion order gets its own case. One request succeeds, the other receives
   HTTP 503 and must recover by keyboard retry. The runner checks the partial
   state, verifies the completed work survives retry and checks all paths'
   read endpoints after reload. Only one decision and one pair per route are
   supported. Nested forks, loops and arbitrary predicates are outside this format.

See [the executable order contract](../../engine/warehouse.ts) and
[the generated application sources](../../engine/blueprint/warehouse).
Run `npm run warehouse` and open `.loom/warehouse-<id>/evidence.json`.
The 18 browser, locale and viewport combinations each require `stock-0`
(inventory first), `stock-1` (station first) and `shortage-0` (backorder).
Inspect `release.browser[]` for `decision`, `overlap` (the two intercepted
endpoints in completion order), `joined`, `persisted`, step attempts, selected
IDs, captures and accessibility findings. Both parallel steps share a partial
state screenshot. The gate rejects missing cases and inconsistent attempts.
Run `npm run warehouse:mutations` for Chromium checks against an early join,
serialized requests, an actionable wrong branch, a dropped write and a duplicate.

### Generated project checks

The controller checks static import boundaries and cycles, injects strict TypeScript
settings and runs the Node test entry, Vite production build and browser verification.
Keep validation in contracts/, React and Mantine in web/ and Hono in server/.
Use explicit relative paths including file extensions. A missing or stale manifest
needs a new reviewed candidate. Retain the last verified image while migrating.

Run `npm run showcase` to test generation without an AI account. Inspect the lesson
directory printed by that command. Each scenario has 18 cells across Chromium,
Firefox and WebKit at 375, 768 and 1440 CSS pixels in Persian and English. A first
render is recorded separately. The controller compares three captures at staggered intervals and checks
prior accepted captures when the reviewed design matches. During each capture, `engine/browser.ts`
keeps caret hiding in one persistent stylesheet (`caret: 'initial'`) and takes one warm-up
screenshot before the strict byte-equality check so Chromium does not flip sub-pixel corner
antialiasing or keep a lingering touch tap-highlight overlay across paired captures; real pixel
flicker still fails with `Unstable rendering`. Review scope changes
with the owner before implementing a new design. Never overwrite a reference to
resolve an unexpected difference.

Generated builds run `node loom-tests.ts` after type checking. It reads the approved
IDs from `loom-criteria.txt` and collects passing test names from the Node test runner.
For example, a passing test named `AC-1 create a reservation` covers AC-1. Comments,
unloaded files and suite headings do not count. Failed, skipped and unfinished tests
block the build. Reviewers still need to check the assertions.

For a real project, the visual task lists local captures and previous findings.
Use the screenshot selector on the project or open the files named in the task.
Submit a comparison and at least one finding with location, severity, observation
and fix. Use `resolved` for a verified success. Continuing reuses the verified
build and checks the capture hashes again. Either a blocking finding or an
unexpected difference from the same design prevents release.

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
