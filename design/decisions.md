# Decisions for the rebuild

## Owner decisions

| ID | Options and recommendation | Owner response | Consequence |
| --- | --- | --- | --- |
| D1 | Expand Studio or rebuild Loom with a substantial reference app. Recommend the rebuild. | Rebuild Loom. Prove issue through rollback. | Preserve Studio independently. Exercise actual development and recovery. |
| D2 | Simulated PRs or live private repositories. Initially proposed local simulation. | Real GitHub integration and PRs. | A private sandbox, permissions and a second human reviewer are needed to prove the live path. |
| D3 | Dedicated GitHub App or operator CLI. Initially proposed an App for narrower credentials. | GitHub CLI and explicit allowlist. Keep code local. | Verify account and repository on every privileged operation. The CLI account may hold broader rights than Loom. |
| D4 | Single approver or separate scope and merge gates. Recommend separate gates. | Approve scope before coding and require independent review before merge. | Scope is versioned. Changing the PR head invalidates review evidence. |
| D5 | Local or staging rollback. Recommend local verified releases. | Local, preserve data and Git history, record operator and reason. | Require backward-compatible schema and an earlier healthy artifact. |
| D6 | Immediate log disposal or 30 days. Recommend 30 days for diagnosis. | Redacted logs for 30 days, links, decisions and releases until project deletion. Leave GitHub history intact. | Purge local expired logs on startup and daily. Deletion never closes remote issues or PRs. |
| D11 | English console, Persian sites or a bilingual product | Persian and English switcher across interfaces. | Both the console and tracker demonstrate the rules for generated sites. |
| D12 | Fixed regional assumptions or project discovery | Decide dates, numbers and prices during discovery. For Loom and Thread use Persian first, Jalali dates and Persian digits in Persian, Gregorian dates and Latin digits in English, Tehran time in both. | Persist UTC instants. Neither demo needs currency fields. |
| D13 | Layout-only or comprehensive Persian support | Require RTL, bidirectional text, ی/ک normalization, half-spaces, local fonts, Persian search, mobile accessibility, SEO and relevant Iranian phone, address and postal fields. | Test these as release criteria. Never add contact data collection just to demonstrate a rule. |

## Prior review and current recommendations

D7–D10 were included in approved revision 4dcf832a36ee. The owner subsequently
selected erfuun/loom for read-only access. Do not use it for live writes.
Use isolated local tests until a separate private sandbox is authorized.

| ID | Options | Recommendation and consequence | Status |
| --- | --- | --- | --- |
| D7 | Project tracker or another booking example | A separate project tracker with per-user saved filters exercises access, concurrency and migrations. | Approved |
| D8 | Shared hosted service or local operator console | Loopback console on a trusted workstation. Configure owner and operator GitHub IDs per repo. Reviewers act through GitHub. No shared server login. | Approved |
| D9 | Unrestricted shell automation or constrained local handoff | Allow local editor changes in isolated worktrees. Run reviewed checks inside disposable containers with no credentials. No automatic AI uploads. | Approved |
| D10 | One approval for all writes or specific confirmations | Preview and confirm each remote write and local deployment. No permission to spend, publish or modify a repository is included in design approval. | Approved |
| D14 | Inline translations or shared locale catalogs | Versioned local catalogs, browser Intl, a locally licensed Persian font and automated key parity. Keep identifiers, code and original user text unchanged. | Proposed |

## Design exploration and sample revision

Use visual-baseline-1 (0050ea0) as the comparison point for these apps. Preserve the Persian-first defaults, accessible contrast and local fonts. The artwork and palette are specific to these products. Future projects derive their own visual language.

Three approaches to the same review task informed this proposal.

- A chronological journal puts discussion and decisions first. It reads well on phones but hides the queue.
- A dense table puts sorting and bulk scanning first. It helps triage but leaves little room for explanations.
- A linked overview and inspector keeps the current item beside its context. It costs horizontal space, so on phones open one focused view and restore the prior position on return. Recommended for these two apps.

For Loom use an interactive release timeline with evidence at each stop. For Thread use a board with compact issue cards, a list alternative and a focused detail pane. Show hierarchy through spacing, Persian typography and purposeful movement. Keep artwork away from dense working areas. No new external services, paid calls, production deployment or permission changes.

## Architecture and automated product quality

D15. Use Node and strict TypeScript throughout the active controller, CLI, API,
web applications, test harness and new project templates. Keep Studio isolated
as a compatibility fixture. Preserve documented entry points via thin launchers,
existing databases, Git history, bilingual defaults and historical approvals.

D16. Use a complete React component framework by default, including small
interactive projects. Build shared accessible interaction patterns, direction,
validation and focus management once. Give Loom and Thread separate themes and
feature compositions. Future projects derive their own visual identity during
discovery. The stack review records project constraints and explicitly justifies
deviations. A silent fallback to bespoke DOM widgets fails review.

D17. No person runs tests, reviews screenshots or authorizes a UX result.
Replace the local visual answer file and manual keyboard step with automated
evidence and release decisions. Report measured behavior, visual differences
and limitations separately. A pass does not prove subjective satisfaction.
The original scope owner, independent merge reviewer and external action
permissions remain unchanged. Do not send screenshots, source or traces to
external providers. Reuse local hardware and synthetic data.

## Conditional and parallel journeys

Use a bounded, declarative workflow in the generated journey contract. Conditions
compare independently read record fields with reviewed values. Parallel paths
share the selected order and session, own separate writes and meet at a join
that requires every path to succeed. Keep existing sequential journeys valid.
Exclude arbitrary scripts, loops, distributed scheduling and live fulfillment.
Use synthetic warehouse orders with no customer information, payments or
shipping integrations. Existing language, privacy and approval rules apply.

## Unified local dashboard

Use the existing Loom dashboard as the entry point for AI projects and
repository changes. Keep the engine's project files and the workspace's
issue records authoritative. Link them by explicit local identifiers.
Never use evidence from one to pass a gate in the other. Thread remains a
separate reference application. Reserve erfuun/loom for Loom source with
writes disabled. Generated projects stay local unless separately authorized.

Default to editor handoff. Show provider routing, data destinations and
possible account usage before any external worker run. Require separate
operator authorization for those calls. Test with isolated handoffs and
scripted responses. Do not spend credits or publish anything for this review.
