# Loom · An agentic web development workshop

Start with a product idea. A team of specialized workers proposes a scope, waits for the owner, builds a web application and reviews its own work. A local controller owns the project state and checks. You choose which AI tools supply the workers.

## فارسی و English

برای شروع، [راهنمای فارسی و انگلیسی](docs/reference/persian.md) را بخوانید.
Loom and Thread open in Persian. Use the language button for English.
See [locale settings and delivery checks](docs/reference/persian.md).

## Local development workspace

Run `npm run workspace` and `npm run tracker` in separate terminals after installing dependencies.
Open [AI projects](http://127.0.0.1:14310/#projects) in Loom (port `14310`) and
[Thread](http://127.0.0.1:14311) (port `14311`). Create a project
such as `library-desk` with editor handoff, write a brief and choose Continue run.
Open each worker task and submit the JSON returned by your editor. Continue
through questions and the versioned review. Live provider runs require a
separate confirmation and can consume account credits. You can also open an
existing CLI project, link it to a tracked issue and inspect its evidence.
See the [dashboard guide](docs/reference/workspace.md#ai-projects).
Run `npm run dashboard:test` for an isolated browser and Docker rehearsal.
See the [workspace guide](app/README.md) and [issue-to-repair tutorial](docs/tutorials/rehearsal.md).
The existing workshop commands below remain available.

### Compare design directions

Run `npm run sample` to open a separate in-memory Thread board at
http://127.0.0.1:14312. The board resets when that process exits.
In Loom, open issue 42 and choose Checks after running `npm run rehearsal`
to compare the recorded check runs. The comparison cannot advance the live issue.

New workshop projects write a bilingual comparison to `.loom/ID/concepts.txt`
beside the reviewed scope. Review the three navigation and interaction sketches,
their tradeoffs, the recommended concept and acceptance checks. Request changes
with `npm run loom -- answer ID "Use the second concept because ..."` before
approving the updated review ID. The recommendation in the approved scope is
the implementation choice.

The lead defines runnable journeys before approval. Verification runs the generated
application in a fresh container per browser, language and viewport. Each journey
injects a failed write, retries, then reads persisted data independently. Screenshots
and accessibility results are collected automatically. Drift from an accepted
reference for the same design blocks the candidate. Inspect `.loom/ID/evidence.json`
and `visual-history.json` for results. After automated checks, open the pending
`visual` handoff, inspect the screenshots against the approved concept, submit
the structured findings and continue the run. This step stays local even when
other workers use a CLI provider. Each AC identifier must appear in a passing
test name from the configured test entry point. The scripted showcase uses synthetic scope
approval and deliberately fails its first health check to exercise repair.

See [architecture and verification](docs/reference/verification.md) for the supported
journey contract, test commands, migration limits and evidence locations.

## Quick start

Use Node.js 24+, npm, Docker with a running daemon, Git and a signed-in AI client (Linux is the primary target for container checks). You can also complete jobs in an editor without an installed AI CLI. Clone the repository and run these commands:

```sh
git clone https://github.com/erfuun/loom.git
cd loom
npm ci
npm ci --prefix app
npm ci --prefix examples/studio
npx playwright install chromium firefox webkit
npm run loom -- doctor
npm start
```

Install all three engines even when CHROMIUM points to a system binary. Use the same project ID to resume. Local files are stored in .loom/ID/. The interview and review screens run in the terminal. To work entirely in chat, give your assistant [the shared instructions](AGENTS.md) and [the orchestration skill](.agents/skills/orchestrate/SKILL.md).

### Try the class demonstration first

```sh
npm test
npm run showcase
```

The showcase uses scripted worker responses and an example owner. It intentionally omits a health endpoint. Watch the review fail, the repair add the route, and the checks run again. The package lookup, npm audit, Docker build, service probes, browser interactions and accessibility checks are real. Internet access is needed for registry queries and uncached downloads. No AI credits are used. For a quick interactive booking demo, run npm run demo and visit http://127.0.0.1:3000 in two tabs.

### Try conditional and parallel journeys

Run `npm run warehouse` with Docker running and Playwright installed. Loom
generates a bilingual fulfillment app and checks 54 cases on fresh databases.
An order with stock requires inventory and a packing station. The browser
starts both operations, retries one after a simulated outage and releases the
order only when both succeed. An unavailable order goes to the backorder queue.
The run uses scripted workers and synthetic orders. No shipments are created.

Run `npm run warehouse:mutations` to check that intentionally broken versions
are rejected. See [journey configuration and evidence](docs/reference/verification.md#conditional-and-parallel-paths).

## Code quality and contributions

Run `npm run quality` to check formatting and lint the engine, scripts, tests and
root configuration. Lint warnings block the check. Use `npm run format` to apply
formatting locally. Run `npm run verify` before submitting a change. It includes
quality checks, strict TypeScript, Studio compatibility, browser journeys, the
booking and warehouse examples, failure detection and the local rollback rehearsal.
Docker must be running.

Follow [the contribution guide](CONTRIBUTING.md) for documentation, issues and
pull requests. GitHub templates are included here and in newly exported projects.

## Choose any supported provider

| Selection | Client | Interface |
| --- | --- | --- |
| codex | Codex | [Noninteractive execution](https://developers.openai.com/codex/noninteractive/) with output schema, JSON events, read-only sandbox and research search |
| claude | Claude Code | [Print mode](https://code.claude.com/docs/en/cli-reference) with JSON schema and restricted tools |
| antigravity | Antigravity CLI | [agy headless mode](https://antigravity.google/docs/cli/headless/) with sandbox and JSON schema file |
| opencode | OpenCode | [run command](https://opencode.ai/docs/cli/commands/) with task attachment and locally validated JSON |
| handoff | Any editor or assistant | Read task.md and save answer.json next to it. Rerun to validate and advance. |

The CLI adapters use installed client authentication and default models. No fixed model generation is required. Run doctor to check installed binaries. It does not check login, credits, tool permissions or model access. The adapters have contract tests with sample responses. Live account behavior depends on each client's current version and settings.

For a mixed team set environment variables **before** starting. Each override sends the relevant project context to that provider. Use only providers approved to receive it. The example uses all four.

```sh
export LOOM_PROVIDER_RESEARCH=antigravity
export LOOM_PROVIDER_WEB=claude
export LOOM_PROVIDER_AUDIT=opencode
npm run loom -- new campus codex "Build a free studio reservation tool for students"
npm run loom -- run campus
```

Use LOOM_MODEL or LOOM_MODEL_WEB and equivalent role suffixes to select models available to your account. Prefer role-specific names when using different providers. Each worker gets a fresh task. Provider capabilities differ. Editors can always use the file handoff. See [the workflow guide](docs/workflow.md) for every role and limit.

## What happens after you start

```mermaid
flowchart TD
  A[Owner brief] --> B[Product + experience + research]
  B --> C{Open decisions?}
  C -->|Yes| D[Owner answers]
  D --> B
  C -->|No| E[Registry checks and shared contract]
  E --> F{Owner approves review ID?}
  F -->|Revise| D
  F -->|Approve| G[Web + server + tests + operations]
  G --> H[Integration]
  H --> I[Quality and safety review]
  I --> J[Container and browser checks]
  I -->|Issues| K[Repair up to twice]
  J -->|Failure| K
  K --> I
  J -->|Pass| L[Evidence and source export]
  L --> M[Optional local deployment and rollback]
```

The controller validates outputs, limits file ownership, saves completed jobs, rechecks dependencies, and invalidates approval after revisions. Independent worker calls can run concurrently. One assistant can also perform the jobs in sequence through handoff. The worker roles live in engine/protocol.ts. The shared engine is independent of optional editor-specific profiles.

## Delivery boundaries

The automatic target is one Linux Node 24 service with an npm lockfile, isolated local persistence, port 3000 and a browser client. Current compatible packages and UI frameworks are researched per project. The delivery template uses Alpine Linux, disabled install scripts, an offline Docker build after dependency installation and one generated GitHub Actions workflow. Packages that require native install scripts, multi-service deployments and managed databases need a different delivery template. Unsupported requirements should be surfaced during scope review.

Generated code is untrusted. Use a disposable development environment with no production credentials. The controller uses temporary provider working directories, validates returned paths and runs application checks in a container. Provider plugins, local CLI settings and the Docker host remain trust boundaries. Browser verification starts a temporary loopback service. The runtime container can make outbound requests. Do not put sensitive data in the brief.

The independent review and automated tests cannot guarantee production readiness. Review the exported source, workflow, browser screenshots and deployment assumptions. Nothing is published by default.

## Repository layout

| Path | Purpose |
| --- | --- |
| `engine/` | Core orchestration engine, worker protocol, provider adapters, delivery and browser/visual verification |
| `app/` | Local Loom workspace dashboard (`14310`), Thread issue tracker (`14311`), and isolated reference rehearsal |
| `examples/studio/` | Interactive booking example app used in demos, smoke tests and CI packaging |
| `scripts/` | CLI entrypoints for scope review/approval gates, acceptance runs, mutations and dashboard tests |
| `tests/` | Unit and integration tests for the engine, policy, locale, routes and dashboard |
| `docs/` | Tutorials, how-to guides, architecture decisions and verification/Persian references |
| `design/` | Reviewed scope, stack, decisions, spec, plan and approval record checked by `npm run gate` |
| `.agents/` | Shared agent skills (`orchestrate`, `stack-research`, `web-delivery`, `ship-web`) |

## Further reading

- [Commands, handoffs, recovery and release gates](docs/workflow.md)
- [Workspace dashboard and API reference](docs/reference/workspace.md)
- [Architecture and verification contract](docs/reference/verification.md)
- [Private GitHub setup](docs/how-to/github.md)
- [Workflow design decisions](docs/explanation/decisions.md)
- [Workspace operations runbook](app/RUNBOOK.md)
- [Class demonstration and evaluation](docs/class.md)
- [Shared agent instructions](AGENTS.md)
- [Current stack research](.agents/skills/stack-research/SKILL.md)

## License

MIT — see [LICENSE](LICENSE).
