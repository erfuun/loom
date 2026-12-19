# Implementation checkpoint · 2026-12-19

Scope 4dcf832a36ee. Baseline 893fa62. Approval 438e008. Initial tracker 83add64.
The first test failed on the absent Store module. The following checks ran on
Windows with Node 26.14.0, Git 2.56.1, Chrome and Kiri Docker 27.5.1.

| Scenarios | Evidence | Remaining |
| --- | --- | --- |
| AC-1, AC-7 to AC-9, AC-13, AC-19 | npm test --prefix app passed fixture checks for GitHub filtering, wrong identity, private access, stale reviews, change requests, CSRF and self-review. gh api confirmed an empty private repo with no workflows. | No external writes, merge, real reviewer, rate-limit recovery or sandbox PR exercised. |
| AC-2 to AC-6, AC-12 | npm run e2e --prefix app passed scope to worktree. npm run verify passed including version checks, owner denial, stale approvals, replay conflicts, interrupted status and feature docs policy. | Full interruption reconciliation, cancel during checks and distributed race testing remain. |
| AC-5, AC-6 | node app/rehearse.mjs passed. Temporary revisions e4aa92e, 6c9a166 and 7564981. Baseline and repair passed nine gates. Faulty revision failed the same AC-14 test and browser assertion. Accessibility skipped on that failure. Local evidence in test-results/rehearsal/checks.json. | Runner assumes reference layout and zero dependencies. No generic runtime packing. |
| AC-10, AC-11 | node app/rollback-test.mjs passed in an isolated volume. Base → feature → base → feature preserved a comment and saved view. | Real merged artifact and failed rollback recovery unproven. |
| AC-14, AC-15, AC-17 | npm test --prefix app passed stale writes, role checks and private views. 50 warm requests over 1,000 issues gave 2.15 ms p95 on this host. npm run e2e --prefix app passed Chrome and selected axe checks at 375 and 1440 px for both apps. Screenshots in app/test-results. | Manual assistive technology, wider role matrix and bilingual coverage remain. |
| AC-16, AC-18 | npm run verify passed formatting, lint, syntax, 12 framework tests, Studio type checks and tests, 8 app tests and build. Retention test ran expiry twice without losing decisions. | Full backup restore, project deletion and console image CI remain. Node reports DEP0190 for the legacy Windows npm launcher. |

No publication. Local GitHub access is configured read-only in ignored state.
Fixture identity selection is for synthetic data only. Local approval in the
rehearsal cannot authorize external writes.

## Bilingual checkpoint · a5db4e02af58

Approval recorded in a4a4c5d. Both previews now use configurable ports, with
defaults 14310 and 14311. GitHub remains read-only. No public deployment.

| Scenarios | Observed proof |
| --- | --- |
| AC-20, AC-21 | npm run e2e --prefix app passed at 375 and 1440 px in Chrome. Checked RTL, LTR, a mixed-language draft, dialog switch, reload, keyboard submission, bundled font, overflow and selected axe rules. Captures in app/test-results. Live check followed the console link and verified both titles and a Persian digit search. |
| AC-22, AC-23 | npm run verify passed 15 framework, 1 Studio and 11 application tests. Included Tehran New Year rollover, invalid date, original text preservation, normalization and static translation keys. |
| AC-24 | Both discovery paths validate locale decisions. Tests blocked absent choices and a currency-only response. Synthetic contacts covered international phone notation, leading zero postal codes, invalid input and Persian addresses. |
| AC-25 | npm run showcase generated an isolated private example, passed four browser journeys and captured both endpoints of each in .loom/lesson-1797708247119. Catalog tests rejected missing and empty translations. npm run rehearsal exercised the bilingual candidate, expected privacy failure, corrected candidate and data-preserving rollback. |

Manual screen-reader and translation review, public search engine indexing and
live GitHub Actions remain unverified. The generated example is private.
No real contact records, currency conversion or external publication were used.

## Design exploration · 0d6f5575030e

Compared with the local visual-baseline-1 tag at 0050ea0. Eight baseline
captures are in .loom/visual-baseline-0050ea0. Results for the current apps
are in app/test-results. The new 768 px size has no historical capture.

- AC-26 and AC-27. The local showcase at .loom/lesson-1797724000360 includes
  concepts.txt, visual-history.json and six pairs of screenshots. The fixture
  uses a scripted verdict. Automated checks verify structure, known cosmetic
  duplicates, missing or changed images and bounded repair. Evaluating originality
  and resolving subjective findings still requires local visual review.
- AC-28. Keyboard inspection of issue 42 retained draft text and caused no
  writes. The Checks comparison reads separate rehearsal results. It never
  changes approval or promotion state. The 768 px Persian comparison exposed
  clipped textareas. Single-column fields and content sizing corrected it.
  Reload now localizes untouched examples while retaining edits.
- AC-29 and AC-30. The board uses the same versioned edits as the list.
  Initial sample previews collapsed under flex sizing. A new browser assertion
  checks their rendered height. Tested return focus, stale edits from a second
  browser context, Persian search, empty results, member removal and counts
  beyond 100 rows. Sample sessions use a separate cookie and in-memory database.
- npm run verify passed 18 framework tests, 1 Studio test and 13 application
  tests. npm run e2e --prefix app exercised Chrome at 375, 768 and 1440 px.
  npm run rehearsal reproduced the privacy failure, verified repair and
  exercised rollback locally. No live GitHub writes, paid providers, production
  deployment, physical-device testing or independent human review.
