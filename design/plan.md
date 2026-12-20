# Delivery plan

Run the scope gate before product work. Keep the existing engine available until
the replacement passes its checks. Use app/ for the new console, shared workflow
library, CLI and tests, and app/reference/ for the standalone tracker. Keep external
actions opt-in. Link each test and recorded result to the following scenarios.

| Slice and coverage | Implementation and dependencies | Proof and recovery |
| --- | --- | --- |
| 1. Workspace, AC-1, AC-12, AC-13, AC-18, AC-19 | SQLite migrations, local server, CLI, allowlist, GitHub adapter, operations journal and retention task. Requires Git, gh and Node. | Contract tests cover pagination, races, crash injection, account changes, retry limits, redaction and deletion. Restore a pre-migration backup in isolation. |
| 2. Intake and coding, AC-2, AC-3, AC-4 | Queue, scope diff, approvals and isolated worktrees on slice 1. | API and Git integration tests prove stale approvals and branch collisions fail. Compare original working tree before and after. Keep interrupted work recoverable. |
| 3. Tracker baseline and feature, AC-14, AC-17 | Separate tracker server, migrations, UI, synthetic sessions and seeded dataset. Keep baseline and saved-view feature as distinct reproducible revisions. | Test role matrix, stale updates, filtering, user isolation and latency. Reopen the baseline against upgraded data. |
| 4. Checks and repairs, AC-5, AC-6 | Container runner, individual evidence, policy checks for docs, issue and PR content, failure timeline and bounded repair loop. Depends on slices 2 and 3 and a working daemon. | Run a failing isolation test and a corrected revision. Record exit codes, timeouts and unchanged test assertions. Quarantine failed artifacts. |
| 5. GitHub delivery, AC-7, AC-8, AC-9 | Branch publication, linked PR, review threads, check synchronization and expected-head merge on slice 4. | Exercise deterministic API fixtures first. With specific authorization, repeat in a private sandbox and record URLs, reviewed SHAs, rejection and approval. On conflict stop and resync. Never force-push. |
| 6. Release, AC-10, AC-11 | Build merged source, record digest and schema compatibility, run local health probes and switch the active deployment. | Probe the actual feature before and after rollback and compare stored records. Fail a target health probe and recover the prior healthy service. Preserve incident history. |
| 7. Acceptance, AC-15, AC-16 | Responsive screens throughout, keyboard and assistive testing, clean installation, CI, documentation and recovery runbook. | Capture both viewport sizes, axe output, automated keyboard results, backup restore and CLI transcripts. Keep the legacy entry point if any required check fails. |

## Bilingual revision

| Slice and coverage | Implementation and dependencies | Proof and recovery |
| --- | --- | --- |
| 8. Discovery and contracts, AC-24 | Update both discovery paths, worker schemas, generation rules and templates. Record project-specific display choices and conditional contact requirements. | Test incomplete and complete briefs, currency ambiguity, privacy and contact fixtures. Preserve older approvals as historical evidence only. |
| 9. Interface and search, AC-20, AC-21, AC-22, AC-23 | Locale catalogs, selector, CLI language option, bundled font, logical CSS, Intl formatting and shared search keys. Preserve existing data and opaque values. | Test both languages, persistent preference, forms, keyboard, directionality, year boundaries and search variants. Rebuild derived indexes from original values if needed. |
| 10. Delivery checks, AC-25 | Extend local and generated CI, browser and documentation gates. Apply changed-file tests and documentation requirements adapted from the owner's Python plugin. | Store bilingual screenshots and accessibility reports. Fail on missing keys, layout regressions and indexing errors. Roll back the candidate while keeping the gates active. |

## Operations and evidence

Run formatting, lint, syntax, unit, API, Git, migration and browser tests on clean
installs. Validate templates and links. Use a secret-free CI job for pull requests.
Require explicit sandbox authorization for live writes and check billing before
triggering workflows. Never count fixture results as live evidence. Record commands,
durations, commit IDs, failures and skipped work in progress.md outside design/.

Use configurable console, tracker and deployment ports. Verify that the console
link follows the actual tracker URL. Windows reserved ports 4265–4364 during
testing, so use 14310 and 14311 locally when the defaults are unavailable.

Use additive versioned migrations with a preflight compatibility check, consistent
SQLite backups and a restore drill. Monitor queue age, expired leases, failed checks,
GitHub throttling, health and free disk. Surface issues locally to the operator.
On incident freeze promotion, reconcile in-flight work, verify the previous image,
restore service, check data and log the outcome. No remote rollout in this scope.

## Visual revision sequence

1. AC-26 and AC-27. Extend the design task, structured output, review and evidence checks. Test missing concepts, cosmetic duplicates, missing captures, blocking findings, repair and compatibility with existing work. Use the existing handoff flow.
2. AC-28. Exercise the timeline with the issue 42 rehearsal. Inspect failed and repaired runs, verify no mutation on navigation and preserve draft text. Show actual evidence only.
3. AC-29 and AC-30. Build the isolated sample and exercise list to board to edit to reopen, keyboard return, permission failure, conflict recovery, filter privacy and more than 100 matches. Reuse the existing tracker authorization and version checks.
4. Compare both apps with local captures from 0050ea0. Review Persian and English at all three widths, keyboard and reduced-motion behavior, empty and error states. Record findings and remaining limits. Run npm run verify, app browser tests and the isolated failure, repair and rollback rehearsal. Leave external writes disabled.

## Architecture and automated UX rollout

1. Freeze observable behavior at 90bb2bd and preserve the older visual reference.
   Inventory commands, contracts, private routes, database schema, messages,
   permissions and UI states. Write failing regressions for lost comment drafts,
   stale identity results and a click with pre-existing text. Build the trusted
   scenario manifest, independent outcomes and test fixtures before replacing UI.
2. AC-31 and AC-32. Migrate incrementally to strict TS with package entry points,
   a single lock strategy per deployable, reproducible builds and import checks.
   Separate domain policies, application use cases and ports, HTTP and worker
   adapters, persistence and composition roots. Only adapters access the file
   system, GitHub CLI, subprocesses or SQLite. Share pure runtime contracts with
   the client. Type-check all packages including tests. Preserve startup scripts,
   paths, backups, in-flight operations, audit retention and old release recovery.
3. AC-33, AC-37 and AC-38. Build shared Mantine foundations, then migrate
   Thread and Loom one feature at a time. Keep routing, form drafts, server data
   and transient overlays separate. Use feature-specific controllers, typed API
   clients and cancellation or sequence guards. Keep presentation components
   free of network and persistence calls. Preserve a portable standalone tracker
   and a reproducible Docker rehearsal with a locked offline build.
4. AC-34 through AC-36. Require a task-to-test map before coding. Run domain,
   contract, real database, component, integration and browser tests. Record
   per-task steps, visible feedback and completion latency. Pin repeatable test
   conditions and budgets before execution. For these apps require pending
   feedback within 200 ms on a deliberately delayed request, preserve AC-17,
   and reject duplicate writes, lost drafts and unbounded waiting. Future
   projects record task-specific limits in scope. Prove each gate with a
   deliberately faulty disposable fixture, then restore and verify the fix.
5. AC-39 and AC-40. Replace the local visual handoff with deterministic
   comparisons of measured behavior, rendered states and prior evidence.
   No manual UX or screenshot decision and no AI calls in the test path.
   Make the complete verified command the default locally and in CI. Fast
   development subsets cannot mark a release ready. Use trusted orchestration
   outside generated service code, isolated workers, synthetic data and a
   fresh database per scenario. Require all shards and bind reports to the
   exact build. Include repair evidence and rollback on the same candidate.
6. Apply the architecture and tests to discovery, job schemas, generation,
   dependency verification, the current apps, the scripted showcase, exported
   projects and CI templates. Verify a new generated project from a clean
   directory, run the full browser matrix and local rollback, and document
   commands, results, costs and residual limitations. Keep historical evidence
   readable. Reject unsupported legacy candidates with a migration message
   before promotion. No production or GitHub writes.

## Conditional and parallel journeys

1. AC-41. Extend the typed contract, discovery and worker instructions.
   Validate route coverage and compatibility with sequential journeys.
2. AC-42 and AC-43. Build the synthetic fulfillment fixture with SQLite and
   bilingual controls. Coordinate independent requests in Playwright with
   deterministic barriers, bounded timeouts and independent state reads.
   Test completion orders and deliberately broken implementations.
3. AC-44. Derive required cases before running the matrix, validate path
   evidence, document the example and run the complete local verification gate.

## Unified local dashboard

1. AC-45 and AC-46. Connect the existing console to engine projects through
   typed local operations. Add project navigation, issue links, discovery,
   provider consent and versioned review screens.
2. AC-47. Share execution and locking between CLI and dashboard. Add
   progress, validated editor handoff, repair history and restart recovery.
3. AC-48. Reuse release verification and local delivery operations. Provide
   scoped access to evidence and confirmed actions with an audit trail.
4. AC-49. Run isolated end-to-end and failure scenarios and the full release
   gate. Keep real GitHub, paid providers and external deployment out of tests.
