# Loom · Issue to release

## Reference journey

A maintainer connects a private GitHub repository containing the reference project
tracker. A real feature issue asks for a saved “Needs review” view. The tracker
already supports issue search, assignees, priority, labels, comments and activity.
The view must survive restart, remain private to its owner, and handle removed
labels and empty results. Ship the change through Loom, deliberately omit the
owner filter in a sandbox change, observe the isolation test fail, repair it,
open a real PR, request changes, recheck, obtain independent approval, merge,
verify the result and roll back. Prove the old UI returns and records survive.

## Workspaces

Rebuild the main Loom workflow with one shared state machine for CLI and web.
Keep the legacy workshop and Studio example independent. Preserve existing
project data and commands. Do not silently move old approvals to the new flow.
Build the tracker as a separate runnable reference project with its own tests,
fixtures, migrations, lockfile and release history. Use synthetic records.

Loom shows a repository switcher, searchable issue queue with filters, issue detail,
scope revisions, implementation diff, check attempts and logs, PR discussion and
review status, deployment history and incident log. Each view links to the relevant
GitHub object. Show empty, loading, stale, denied, offline, rate-limited, failed and
success states. Preserve draft edits on recoverable errors. Explain blocked actions.

## State and invariants

Intake → scoped → approved → implementing → checking → PR open → approved for merge
→ merged → verified release → active. Checks can fail into repair or blocked.
Permit two repair attempts before explicit intervention. Changes requested reopen
implementation. Cancel before merge without deleting remote work. Reopen with a new
revision. A rollback adds an incident and a new deployment event.

Store repositories by GitHub numeric ID, issues by repository and number, scope
revisions by digest, approvals by revision and actor, branches by base and head,
check runs by commit and attempt, PRs by repository and number, reviews by reviewer
and commit, releases by immutable artifact ID and source SHA, and deployments by
environment and sequence. Store operation keys, payload digests, leases and an
append-only event stream. Enforce foreign keys and versioned writes. Reconcile
interrupted remote writes against GitHub before resuming. Never blindly repeat a POST.

## Trust and data boundaries

Bind to loopback on a separate port from Studio. Validate Host, Origin, session and
CSRF token on mutations. No cross-origin access. Configure the allowed private repo
IDs, exact names, GitHub host, owner IDs and operator IDs outside the browser.
Verify the active CLI account and repository permissions before each action. Block
account changes, public repos, wrong remotes, forks and unknown access. Only the
configured owner approves scope. Authorized developers implement and propose PRs.
Require at least one current approving human with write access who is independent
of the PR author and implementers. Respect stricter GitHub branch rules. Operators
confirm merge, local activation and emergency rollback. Confirm each GitHub write
against its exact target and payload. No direct default-branch push or admin bypass.

Run only reviewed check definitions in isolated disposable containers. No host
socket, credentials or network during code execution. Prepare locked dependencies
separately without install scripts. Keep repository code on the workstation except
explicitly approved GitHub writes. No provider uploads. Store issue and PR references,
decisions, evidence summaries and release history until confirmed project deletion.
Do not persist raw remote bodies or credentials. Redact logs before storage and
remove after 30 days, including rotated copies. Show deletion impact, preserve
user worktrees and remote history and refuse deletion during active work.

The tracker uses local synthetic accounts with separate sessions and project
membership. Members can read team issues and add comments, assignees and maintainers
can change status, and only maintainers manage membership. Saved views are private.
Exclude public hosting, live customer records, automatic spending, production
deployment and irreversible schema changes.

## API contract

- GET /api/repos and GET /api/repos/:id/issues?cursor=… return authorized pages. POST /api/repos/:id/import with `{"number":42}` returns 201 and `{"change":"c42","version":1,"state":"intake"}`.
- GET /api/changes/:id returns scope, head, next actions and version. PUT /api/changes/:id/scope accepts outcome, exclusions, criteria, docs and rollback. POST /api/changes/:id/approve accepts `{"digest":"<reviewed digest>"}`.
- POST /api/changes/:id/{start,check,repair,cancel,sync,publish,merge,deploy} starts a named action. Remote mutations need a one-use confirmation tied to the preview and SHA. Return 202 with a job ID. GET /api/jobs/:id and GET /api/changes/:id/events expose progress and redacted evidence.
- GET /api/releases lists verified candidates. POST /api/releases/:id/rollback requires a reason and confirmation. DELETE /api/projects/:id requires an explicit deletion preview and confirmation.
- Use If-Match on versioned writes and Idempotency-Key for commands. Return structured errors such as 409 `{"code":"STALE_HEAD","retryable":false}`. Distinguish 400 malformed, 401 login, 403 denied, 404 hidden or missing, 409 conflict, 422 invalid, 429 limited and 503 unavailable.
- Tracker API uses POST and DELETE /api/session, GET and POST /api/issues, PATCH /api/issues/:id, POST /api/issues/:id/comments and GET, POST and DELETE for saved views under /api/views. Derive ownership from the session and enforce version checks on edits.

## Persian and English interface contract

Apply to the new Loom console, CLI prompts, Thread and newly generated websites.
Keep Studio independent. Provide a visible فارسی / English selector on every screen,
including sign-in, loading, errors and dialogs. Provide a CLI language flag and saved
preference. Translate system copy, controls, field hints, status messages, examples,
accessible names and validation. Keep commands, API field names, Git revisions,
machine logs and user-authored content intact. Localize surrounding explanations.
Use explicit lang and dir on the document, logical CSS, directional icon mirroring
where meaningful and isolated LTR runs for technical values. Use auto direction
for user content. Keep reading, tab and visual order aligned. Preserve current
route, drafts, selected issue and filters while switching languages.

Use Persian typography with local licensed assets and sufficient line height.
Preserve original input, including U+200C half-spaces. Normalize Arabic kaf and
yeh variants for search, including ك/ک and ي/ی, and support space and half-space
search variants and equivalent Arabic, Persian and Latin digits. Never normalize
passwords, hashes, opaque identifiers or source code. Validate on the server too.

For generated projects ask separately about calendar, timezone, digit display,
amount precision, display and storage currencies, conversion, rounding and labels
as applicable. Record explicit choices or documented non-applicability. Never
infer rial or toman from a locale. Ask whether Iranian contact data is needed.
Where applicable, accept local and international telephone notation, preserve
postal-code leading zeros, support Persian address text and validate agreed
formats with synthetic fixtures. Keep sensitive fields out of logs.

Public multilingual content needs discoverable locale URLs, localized metadata,
canonical and alternate links and appropriate sitemap entries. Keep private
workspaces and authenticated screens out of indexes. Verify the generated output
and include failures in the existing repair cycle. No indexing or publishing
private demo content.

## Acceptance scenarios

- AC-1 Given an authorized repository, when the maintainer imports issues across pages, then exclude PRs, preserve labels and assignees and avoid duplicates on refresh.
- AC-2 Given a feature request, when required outcome, exclusions, acceptance tests, documentation impact or rollback plan are missing, then block scope submission and identify each gap.
- AC-3 Given a reviewed scope, when the owner approves its exact digest, then allow work. A stale digest, changed requirements or revoked approval blocks new changes and invalidates downstream signoff.
- AC-4 Given approved work, when a developer starts it, then create an isolated Git branch from the recorded base, show the diff and preserve unrelated local edits. Reject missing bases, unsafe paths and branch collisions.
- AC-5 Given a candidate commit, when checks run, then capture formatting, lint, type or syntax checks, tests, build, dependency audit, documentation, browser and accessibility results individually. A missing, skipped, timed-out or failed required check blocks promotion.
- AC-6 Given a failing owner-isolation test, when the developer repairs the query, then retain failure evidence, rerun all gates on the new commit and block repeated failures after the repair limit. Never weaken the assertion.
- AC-7 Given a passing commit, when publication is confirmed, then push only its branch and open one real linked PR with summary, acceptance evidence, documentation impact, risk and rollback. Reconcile a lost response without duplication.
- AC-8 Given an open PR, when review is missing, self-authored, dismissed, superseded, from a bot or against an old head, then block merge. Surface change requests, open review threads, conflicts and missing required checks.
- AC-9 Given independent approval and green checks, when merge is confirmed, then recheck permissions, base and head, enforce repository rules and merge only the expected SHA. A racing push fails closed.
- AC-10 Given the merged revision, when packaging succeeds, then test that exact artifact and record its digest, health results and compatible schema versions. Failed health leaves the last healthy version available.
- AC-11 Given two verified releases, when an authorized operator rolls back with a reason, then restore the prior compatible artifact, probe health and record the incident. Reject missing, tampered or incompatible targets. Recover the active version on failed rollback.
- AC-12 Given two tabs or a restart during a write, when the same action is retried, then produce one effect. Reject divergent reuse and stale versions. Reconcile interrupted Git and GitHub operations before continuing.
- AC-13 Given revoked permissions, private repository removal, expired credentials, secondary limits or outages, when syncing, then show a safe recovery path and prevent unauthorized work. Respect retry headers and never leak credentials.
- AC-14 Given two tracker users, when they create, assign, label, discuss, filter and reopen issues, then preserve activity across restart. Enforce saved-view isolation, validation, duplicate-name handling and empty results on the feature release.
- AC-15 Given keyboard and mobile users, when they navigate the journey, then retain visible focus, announce results, restore focus after dialogs and avoid horizontal page overflow at 375 and 1440 px. Target WCAG 2.2 AA with zero serious or critical axe findings.
- AC-16 Given a clean checkout and a backup, when a maintainer follows the docs, then reproduce setup, migrations, checks, restore and rollback. Verify links, issue and PR templates and document every skipped external test.
- AC-17 Given 1,000 synthetic issues, when filtering locally, then return the first page within 300 ms at p95 over 50 warm requests on the recorded test host. Show progress for long jobs and allow cancellation before publication.
- AC-18 Given expired logs and retained decisions, when cleanup runs twice, then only expired logs disappear. Confirmed project deletion removes local records without changing GitHub history or user files.
- AC-19 Given a different CLI account, disallowed repository, cross-origin request or untrusted check, when an action is attempted, then deny it without exposing code, secrets or a writable host mount.
- AC-20 Given a first visit, when a user opens Loom or Thread, then show Persian RTL. Switching to English sets English LTR, retains state and persists across reload. Test all routes, dialogs, errors and CLI copy for missing translation keys.
- AC-21 Given mixed text such as «رفع خطای API در PR #42», when viewed on mobile and desktop in either language, then identifiers remain readable and copyable. Test keyboard order, zoom, long labels, offline fonts and screen-reader announcements.
- AC-22 Given 2026-03-20T21:00:00Z, when switching languages, then the same instant renders as ۱ فروردین ۱۴۰۵ or March 21, 2026 in Tehran. Test midnight, year boundaries, invalid dates, digit display and unchanged machine values.
- AC-23 Given records containing «مي‌روم», «می‌روم», «كالا» and mixed digits, when users search equivalent spellings, then match normalized keys and display the original text. Preserve half-spaces when editing and copying.
- AC-24 Given a new site brief, when locale or relevant pricing or contact decisions are missing, then ask during discovery before approving the scope. Test both applicable and absent contact fields, invalid formats, leading zeros and privacy.
- AC-25 Given a generated site, when bilingual coverage, RTL, localized metadata, private indexing rules or accessibility fail, then block delivery with actionable findings. Verify both languages at 375 and 1440 pixels and retain separate evidence.

## Visual design and interaction review

- AC-26 For new website work, Loom presents three concepts before scope approval. Each shows the same primary task, real bilingual example copy, desktop and mobile sketches, navigation, typography, a distinctive interaction and a tradeoff. Changing only colors, fonts or decoration fails review. Recommend one concept with a reason grounded in the audience. Preserve the choice and acceptance criteria in the reviewed scope. Keep prior approvals readable.
- AC-27 During design review compare the chosen concept with the running implementation and any prior baseline. Record specific findings, severity, fixes and new captures. Verify overflow, focus, interaction, reduced motion and bilingual layouts at 375, 768 and 1440 pixels. Block missing evidence and open blocking defects. Report visual judgment separately from automated checks. A missing baseline on a new site is explicit.
- AC-28 Loom makes the next decision visible in the issue workspace. Selecting a workflow stage reveals its actual history and evidence, including a failed check and its repair. Unreached stages explain their prerequisites. Inspecting a stage never performs an action or bypasses approval. Retain scope drafts while inspecting evidence.
- AC-29 Thread offers a list and a status board using the same records, search and selection. A keyboard or touch user can inspect a card, change status through the existing authorized edit action and return to the same context. Show stale updates and denied actions without claiming success. Counts and filtering cover matching records beyond the first 100. Saved filters remain private.
- AC-30 Provide a repeatable isolated local sample with at least 30 coherent bilingual team issues across statuses, priorities, owners and discussion histories. Cover long titles, mixed identifiers, empty results, a removed member and concurrent edits. Use a separate large fixture for pagination. Never seed an existing operator database or send data to GitHub.

## Architecture and automated UX acceptance

These criteria extend AC-1 through AC-30. Automated review replaces the manual
visual verdict in AC-27. Apply them to Loom, Thread, local generation, isolated
candidate verification and exported CI. Test Studio as a compatibility fixture.

- AC-31. On a clean checkout and a freshly generated application, enforce strict TypeScript for client, server, shared contracts, controller and tests. Reject missing type checks, unchecked application JS, invalid imports, disabled strictness, unchecked suppression and circular feature dependencies. Execute a generated sample and intentionally break a boundary to prove the gate rejects it.
- AC-32. Validate untrusted inputs and outputs at runtime from one versioned contract. Exercise invalid requests, forbidden fields, role changes, a stale version, replay after timeout, concurrent writes and service failure against the HTTP service and real temporary SQLite files. A failed history write rolls back the mutation. Assert the correct row, actor, event count and data after restart. Preserve Git and deployment reconciliation for external side effects.
- AC-33. Render both products through the chosen UI framework and shared bilingual patterns. Cover buttons, form fields, validation, search, filters, status, overlays, notifications, empty states and recovery. Test components in isolation and in their real screens. No stale response may replace a newer selection. A recoverable failure preserves typed values, announces the problem in context and permits safe retry. Do not expose a previous user's draft or private view.
- AC-34. Every approved task has an executable journey with actor, initial state, action, observable state transition and expected outcome. Include failure and recovery for each critical write. Assert persistence by independent read or reload and check negative side effects. Reject vacuous clicks, pre-existing success text, missing scenarios and assertions disconnected from the chosen item. Mutate a fixture to drop a save, return a stale response and duplicate a write. The corresponding tests must fail.
- AC-35. Execute every critical journey in Playwright Chromium, Firefox and WebKit in Persian and English at 375, 768 and 1440 CSS pixels. The minimum matrix is 18 combinations per journey. Add touch, keyboard-only, zoom or reflow, reduced motion, ordinary motion, long labels and mixed-direction scenarios where relevant. Check reachable controls, visible unobscured focus, modal containment and restoration, logical order, target size, live announcements, translated validation, keyboard escape and absence of clipped content. Block serious or critical axe findings and explicit interaction failures.
- AC-36. Run against a production build with real local persistence. Exercise loading, empty results, malformed input, denied access, offline or timeout, duplicate submission, slow and reordered responses, interrupted sessions, conflict and recovery. Fail unexpected console errors, browser exceptions, failed assets, unexpected network requests and stuck loading. Inject faults at controlled boundaries. Never count a mocked happy path as end-to-end proof.
- AC-37. Thread retains a distinct unsent comment per issue and identity through filtering, board or list changes, drawer navigation, language switches and failed posts during the session. Successful retry creates one comment and one history record. Prove that changing account clears visible drafts and private results, including when session refresh fails. Verify counts, pagination, edit conflicts, removed members, back navigation and focus on the moved card.
- AC-38. Loom preserves drafts and selected context under fast issue or repository changes, slow reads, failed writes and stage inspection. Prove read-only inspection, scope revision and approval invalidation, failed checks, repair, independent review enforcement, denied publication, deployment confirmation and recovery. Test permission and remote failure fixtures without real GitHub writes. Keep the isolated data-preserving rollback rehearsal.
- AC-39. Produce automated before and after captures for critical states in each matrix cell. Use stable fixture clocks, bundled fonts, consistent rendering environments and named dynamic regions. Compare against versioned references from the last accepted build. Separate expected redesigns expressed in the approved scope from unexpected drift. Block unapproved changes outside that scope, missing existing references, broad masking and self-updating snapshots. A new screen requires explicit first-run reporting, two independent matching renders and passing layout and behavior checks. Never grant a visual pass based on a worker declaration.
- AC-40. One documented command and the same CI gate run every required check without prompts. Derive the expected cases from the reviewed contract before execution. Block absent browsers, zero tests, skipped or focused tests, timeouts, flaky retries, stale or incomplete results and failures. Bind evidence to the source, build, browser versions, scenario IDs, locale, viewport and baseline. Provide redacted local diagnostics, screenshots, traces on failure and reproducible commands. Keep raw diagnostic artifacts private and expire them within 30 days. Route defects through the bounded repair loop and rerun all required checks. No manual UX pass, automatic rebaselining, live publication or paid execution.

## Conditional and parallel journeys

- AC-41. Support ordered submits, conditional paths and parallel paths with a required join in one reviewed journey. Resolve decisions from persisted state. Validate coverage before execution and reject ambiguous or missing routes, conflicting writes, unsupported cycles and incomplete evidence. Keep existing single and multi-submit workflows passing.
- AC-42. Generate a bilingual warehouse fulfillment app. Submit an order for allocation. When stock is available, reserve inventory and assign a packing station concurrently for that order. Allow release to packing only after both succeed. When unavailable, create a backorder instead. Verify related records and untouched orders after reload. No real shipments.
- AC-43. Prove both requests are in flight together. Exercise either path finishing first and a partial failure. Block early release, preserve the successful path, retry only the failed path and reject duplicates. Simulate failure and recovery for every critical write. Negative tests must detect serialized execution, a wrong branch, an early join and lost or repeated writes.
- AC-44. Exercise both inventory outcomes across Chromium, Firefox and WebKit in Persian and English at 375, 768 and 1440 pixels. Record decisions, path identity, overlap, attempts, join and persisted outcomes with visual and accessibility evidence. Require all expected cases in the automated release gate. Keep the existing booking regression and run npm run verify.

## Unified local dashboard

- AC-45. From one Persian-first bilingual dashboard, list, create and resume engine projects alongside existing repository changes. Show the next action, stage, recent activity and blockers. Link a project to a tracked issue and navigate both ways. Distinguish scripted examples, editor handoff and live projects. Preserve existing projects and CLI access.
- AC-46. Enter a brief, choose an authorized provider, answer discovery questions, compare design directions, inspect the full scope and journey contract, request revisions and approve the exact current review ID. Require an explicit owner action. Stale approvals and unauthorized provider calls must fail.
- AC-47. Start and resume actual engine runs without blocking the dashboard. Show worker roles, pending tasks, progress, failures and bounded repair history. Support reading handoff tasks and submitting validated answers. Refresh and restart must recover progress. Prevent duplicate execution, conflicting CLI writes, cross-project access and unsafe paths. Protect mutations and redact sensitive diagnostics.
- AC-48. Inspect checks, route and retry results, screenshots and release history. Export verified source locally and offer confirmed local deployment, stop and rollback using existing engine safeguards. Record rollback operator and reason. Preserve repository approval, independent review and release controls. No implicit GitHub writes or production deployments.
- AC-49. Exercise the dashboard from brief through revision, approval, implementation, failed check, repair, evidence, export and local recovery. Use synthetic jobs with actual engine state and local containers. Test stale actions, denied access, interrupted work and separation from issue checks. Run the bilingual browser matrix, accessibility and regression checks through npm run verify. Document launch, limits and evidence.
