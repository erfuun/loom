# Operating the workflow

## Running from a terminal

npm start asks for a project ID and resumes if it exists. The command interface below exposes the same operations. Substitute your project ID, actual answers and the codes printed at the corresponding stage. Run one command at a time. The number of question rounds depends on the project.

```sh
npm run loom -- new campus handoff "Let students reserve campus radio booths"
npm run loom -- run campus
npm run loom -- status campus
npm run loom -- answer campus "No fees. Reject duplicate requests. Keep the demo anonymous and local."
npm run loom -- run campus
npm run loom -- approve campus REVIEW_ID "Owner alias"
npm run loom -- run campus
npm run loom -- export campus ../campus-source
npm run loom -- deploy campus RELEASE_ID 3100
npm run loom -- stop campus
```

Use answer again to change requirements. It reopens the review and clears the active release candidate. An already running deployment remains available. Local approval records are checksums plus an owner label. They detect ordinary edits but do not authenticate a person. Protect the repository and approval environment separately for a team.

## Routing and handoff

| Role group | Roles and artifacts |
| --- | --- |
| Discovery | product identifies business decisions, experience sketches the UI, research checks alternatives and proposed versions |
| Contract | lead merges constraints, shared types, UI selectors, endpoints, risks and acceptance scenarios |
| Implementation | web, server, tests and ops each own one directory |
| Integration | integrate supplies the manifest, shared configuration, README and cross-file corrections |
| Review | Loom formats worker output, quality checks scenarios, UI and docs, audit checks permissions and operational risks |
| Visual review | A local handoff compares the current screenshots with the approved concept and any accepted reference. Blocking findings require repair. Scripted demonstrations use a fixture verdict. |
| Recovery | repair returns complete replacement files, followed by another review |

Use the uppercase role as the suffix to LOOM_PROVIDER_ or LOOM_MODEL_. Model IDs must match the selected tool. For example, LOOM_PROVIDER_TESTS=handoff reserves the test design for a human or an editor. All providers receive the text needed for the job. Review roles receive the full candidate. A client may store its own session history. Only use accounts and tools appropriate for that data.

For a handoff, run the command and read the printed task paths. Give each task.md to your chosen assistant. Ask it to produce only the JSON described at the end. Save the result in answer.json in the same directory, then run again. The pause is reported as a nonzero exit for unattended scripts. Invalid JSON can be corrected and resubmitted. Successful results are cached. No client-specific configuration is required for handoff.

## Bilingual verification

Follow the [Persian and English contract](reference/persian.md). The product
report records regional choices before review. Both 375 and 1440 px journeys
run in isolated containers for fa and en. The exported CI repeats the checks.

## Hooks and evidence

Loom formats generated source in a temporary directory before review. It checks
formatting again and runs Biome lint before installing application dependencies.
Warnings and errors block release. See `release.checks` in evidence.json. Generated
CI repeats both checks on pushes and pull requests. Markdown is reviewed for content.
The engine and generated CI require a nonempty README.md and ops/RUNBOOK.md.
Use [the contribution guide](../CONTRIBUTING.md) for issue and pull request rules.

The engine calls schema, path and ownership checks before accepting results. It rechecks the scope digest before building, then requires two passing reviews, matching direct dependencies, acceptance IDs in executed passing test names, an npm production audit, a Docker build, HTTP probes, journeys in Chromium, Firefox and WebKit and accessibility checks. Generated scripts must still be reviewed for meaningful assertions. The browser runs a declarative tests/journey.json sequence on fresh containers. Serious and critical findings in the selected axe WCAG rule groups block the build. Manual keyboard and assistive technology testing remain important.

Each project directory under .loom/ contains the following files as the workflow progresses.

| File | Use |
| --- | --- |
| state.json | Current stage, owner answers, approval, candidate and deployment history |
| scope.json | Full review packet including proposed dependencies and registry metadata |
| events.jsonl | Append-only sequence of job starts, activity, available usage data, failures, transitions and release operations |
| jobs/ | Task inputs, optional editor answers and validated worker results |
| builds/ | Materialized source, lockfile and generated CI for each build |
| evidence.json | Review findings, image ID, test log excerpt, checks and browser evidence |
| PNG files | Browser captures before and after the journey at 375 and 1440 pixels |

Git users can run git init in a fresh ZIP checkout and git config core.hooksPath .githooks to enable the local commit and push checks. Preserve any existing hooks when integrating into a repository. Framework CI runs the tests and showcase. The exported application has separate CI that builds and probes its image and packages an artifact on manual runs. The full two-width journey runs in the controller.

## Recovery

- Resume with the same ID after interruption. A local process lock guards concurrent runs through the CLI. Job results are keyed by inputs, routing, instructions and schema. A failed sibling does not discard successful work.
- Each CLI job times out after 15 minutes. The default lifetime limit is 30 attempted jobs per project including handoffs. This is a call count, not a spending guarantee. Inspect events.jsonl before setting LOOM_MAX_CALLS to a larger integer.
- On client or authentication failure, fix the tool and resume. To change one route explicitly, set its provider variable. The provider must support research tools for live web research. If blocked, use handoff and supply verified current sources.
- If the registry rejects a proposal, send a revision using answer so discovery can select a supported version. Registry checks validate availability and deprecation. A human should inspect source relevance, pricing and compatibility at review.
- Two repair attempts are allowed per approved scope. After that, read the failure, correct environmental problems or revise the plan with answer. When Docker is unavailable, restore the daemon and run the same project again. A failed daemon preflight pauses verification without spending a repair attempt. Never edit state files to bypass checks.
- Export writes to a new directory. Use the approved image ID for local deployment. A replacement gets a fresh volume. After two deployments, `npm run loom -- rollback campus operator "Incident drill"` restores the previous container with its previous data. Data written to the newer container is not migrated. Stopped containers and volumes are retained. This model is for local rehearsals.
- A hosted release needs environment-specific permissions, backups, health monitoring and an explicit deployment decision. The framework never automatically pushes code or opens cloud resources.
