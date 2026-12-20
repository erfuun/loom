# Loom engineering options · 2026-12-19

## Runtime and integration

Keep the controller in JavaScript. Use the patched Node 24 LTS line for existing CI
compatibility and exercise Node 26 LTS on Windows. The local tools report Node
26.14.0 and Git 2.56.1.windows.2. Check the [release schedule](https://nodejs.org/en/about/previous-releases)
and [December security updates](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
before release. The installed runtime predates 26.15.1. Do not assume a local pass
establishes patch currency.

| Approach | Consistency and recovery | Maintenance and deployment |
| --- | --- | --- |
| Node HTTP, SQLite and browser modules | Transactions enforce unique requests and version checks. Record pending Git operations before executing them and reconcile on restart. | One process and one local disk. Manual routing and validation. Writes serialize. |
| Node HTTP, append-only JSON events and browser modules | Reconstruct state by replay. Need a writer lock, snapshots and recovery for partial writes. | Simple inspection and fewer database concepts. Adds custom query indexes and repair tooling. |

Prefer SQLite for a single workspace with concurrent tabs and searchable history.
Keep transactions short. Never hold one while running tests or Git. Neither option
is designed for multiple hosts sharing a network volume. Check [SQLite guidance](https://www.sqlite.org/whentouse.html),
[Node SQLite](https://nodejs.org/api/sqlite.html), [HTTP](https://nodejs.org/api/http.html)
and [Git worktrees](https://git-scm.com/docs/git-worktree).

## Verification

The npm registry returned the same latest and exact versions as the root pins.
Biome 2.6.11 requires Node 14.21.3+, Playwright 1.66.1 requires 20+, and
@axe-core/playwright 4.14.1 requires 22.12+ with playwright-core 1.0.0+.
No deprecation flags returned. Registry repository fields point to
[Biome](https://github.com/biomejs/biome), [Playwright](https://github.com/microsoft/playwright)
and [axe](https://github.com/dequelabs/axe-core-npm). Reuse these development tools.
Review lockfile changes, audit and rerun clean install, recovery and browser tests
before upgrading. No frontend framework migration is needed.

## Interaction

Use [W3C HTML direction guidance](https://www.w3.org/International/questions/qa-html-dir),
[inline bidi guidance](https://www.w3.org/International/articles/inline-bidi-markup/)
and [Arabic and Persian layout requirements](https://www.w3.org/TR/alreq/).
Use [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
instead of adding date conversion dependencies for display. Node 26.14.0 returned
۱ فروردین ۱۴۰۵ for 2026-03-20T21:00:00Z in Asia/Tehran with fa-IR-u-ca-persian-nu-arabext.
Verify the same boundary in browsers. Prefer locally bundled [Vazirmatn](https://github.com/rastikerdar/vazirmatn)
with its license and system fallbacks. Review the artifact and license before bundling.
No external translation services, remote font calls or new hosting costs.
The owner's [Python stack](https://github.com/erfuun/python-web-stack) provides
a precedent for explicit language and timezone settings. Keep Django-specific
wiring in Python projects. Mirror its behavior-first tests and changed-file gates.

Use a system sans serif face with monospace commit IDs, 8 px spacing, charcoal
text on white, blue selection and labeled status icons. On desktop show an issue
list beside the selected change, its next permitted action and a chronological
evidence panel. On mobile open a dedicated detail view with a back link.
Use native controls and visible focus. Confirm rollback with a keyboard-operable
[dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
that names the current and target versions. Check [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## GitHub and operating costs

Use the installed GitHub CLI 2.106.1 with [credential storage](https://cli.github.com/manual/gh_auth_login)
and [gh api](https://cli.github.com/manual/gh_api). Pin [REST 2026-03-10](https://docs.github.com/en/rest/about-the-rest-api/api-versions)
for [issues](https://docs.github.com/en/rest/issues/issues), [PRs](https://docs.github.com/en/rest/pulls/pulls),
[reviews](https://docs.github.com/en/rest/pulls/reviews) and [checks](https://docs.github.com/en/rest/checks/runs).
Use GraphQL for review threads and [head-matched merge](https://cli.github.com/manual/gh_pr_merge)
without bypass. Paginate, cache reads and honor [retry limits](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api).
Prefer the operator's CLI per D3 over an App that requires installation and credential management.

Assume existing hardware, container runtime and GitHub entitlement. Local work requires
no new paid service. [Private branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
depends on the account plan. [Actions usage](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
can incur charges for private repositories. Check entitlements, workflows, minutes
and storage before any push. Block live tests if unavailable or potentially billable
without separate consent. Docker CLI is installed here but its daemon was unavailable.

## Node and TypeScript architecture revision · 2026-12-19

This selection supersedes the earlier JavaScript and browser-module recommendation.
Keep the private loopback deployment, local GitHub CLI, no-network test execution,
SQLite volume and Node 24 Linux service contract. Recheck the patched
[Node 24 LTS release](https://nodejs.org/en/blog/release/v24.24.0)
and [security notices](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
before pinning an image digest. Exercise a supported patched Node 26 on Windows.
The development host reports Node 26.14.0 and npm 12.2.3. Host versions are
observations, not release pins. No machine-wide upgrade is part of approval.

| Decision | Default | Alternative and tradeoff |
| --- | --- | --- |
| UI | React with Mantine Core, Hooks and Form. Use DirectionProvider for dynamic Persian RTL, a theme per product, CSS modules and accessible primitives for panels, forms and dialogs. | Material UI with Emotion and Stylis RTL provides extensive controls. Its extra style configuration and component overrides add work for these two visual identities. Both require portal, focus, direction and keyboard tests. |
| Service | Hono on Node, runtime Zod contracts and SQLite adapters. One deployable per app, one transaction per local write and its audit event. | Native Node HTTP with the same schema and database has fewer dependencies but duplicates route composition, request parsing and error handling. Keep domain policies independent of both. |
| Rendering | Vite production client for private interactive apps. Build assets once and serve locally under the same origin. | Use static or server-rendered React with the same component framework for public indexable pages where discovery requires it. Verify initial HTML, metadata and hydration. No additional runtime or hosting assumed. |

Use the [Mantine RTL guide](https://mantine.dev/styles/rtl/),
[component styling](https://mantine.dev/styles/styles-api/),
[modal behavior](https://mantine.dev/core/modal/),
[Vite setup](https://mantine.dev/guides/vite/),
[Mantine 9 migration](https://mantine.dev/guides/8x-to-9x/) and
[Material UI RTL setup](https://mui.com/material-ui/customization/right-to-left/).
Check [React versions](https://react.dev/versions),
[React upgrade guidance](https://react.dev/blog/2024/04/25/react-19-upgrade-guide),
[Vite requirements](https://vite.dev/guide/), [Vite migration](https://vite.dev/guide/migration),
[TypeScript strictness](https://www.typescriptlang.org/tsconfig/strict.html),
[Hono for Node](https://hono.dev/docs/getting-started/nodejs) and
[Zod migration](https://zod.dev/v4/changelog).

### Registry evidence and maintenance

Read npm stable tags, exact versions, engine and peer ranges, deprecation and
repository metadata. Candidate versions observed on the review date follow.

- TypeScript 7.1.2, Vite 8.4.4, Biome 2.6.11, @types/node 24.19.5 to match
  the Node 24 deployment contract despite the 26.6.12 latest tag.
- React and react-dom 19.3.1, @types/react 19.3.4, @types/react-dom 19.3.0,
  @mantine/core, @mantine/hooks and @mantine/form 9.9.1. The Mantine peers
  require React 19.2 or compatible later 19.x and matching Hooks.
- Hono 5.0.3, @hono/node-server 2.1.13 and Zod 4.6.7. The adapter accepts
  Hono 5. The Node 24 target satisfies the observed Node 22.12 minimums.
- @playwright/test and playwright 1.66.1, @axe-core/playwright 4.14.1.
  Pin browser revisions and matching OS image. WebKit emulation cannot
  certify Safari on a physical iPhone.
- Alternative checked only. @mui/material and @mui/stylis-plugin-rtl 9.6.0,
  @emotion/react 11.14.0, @emotion/styled 11.14.1 and stylis 4.4.0.

No selected candidate reported deprecation. Registry compatibility is preliminary.
After approval perform a clean locked build, peer resolution, offline production
smoke test, full and production audits, and verify package sources against
[Mantine](https://github.com/mantinedev/mantine/security/advisories),
[Hono](https://github.com/honojs/hono/security/advisories) and
[Vite](https://github.com/vitejs/vite/security/advisories). Apply upgrades in
isolated changes with the same test matrix. Future projects repeat the checks
at discovery. Do not freeze these versions as universal future defaults.

### Interaction and verification

Desktop keeps the queue or board and a detail inspector. Phones show the
selected item with a visible return action and restore the invoking card.
Preserve Vazirmatn, the teal release dial and the indigo Tehran board. Keep
the previous stable content during refresh, announce loading without moving
focus, distinguish no data from no matches and offer a reset. Errors appear
at the failed action with the user's work intact. A successful write shows
the updated item and its history. Follow [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
[dialog guidance](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog),
[Playwright browsers](https://playwright.dev/docs/browsers),
[visual comparisons](https://playwright.dev/docs/test-snapshots),
[retry semantics](https://playwright.dev/docs/test-retries) and
[traces](https://playwright.dev/docs/trace-viewer).

Local execution assumes existing hardware and open-source controls, with zero
new service fees. Budget extra disk for three browser engines and local traces.
Benchmark actual run time and split the existing 15-minute CI job by browser
with a required aggregate check. No hosted CI usage or spend is authorized.
