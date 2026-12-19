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
