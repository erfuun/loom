---
name: ship-web
description: Implement an approved web specification across UI, API, database, CI and deployment and prove acceptance criteria.
---
Run npm run gate first. Read approved documents and progress.md. Use app/ with package.json and package-lock.json. Provide npm scripts check, test and build that invoke real tools. For another runtime, supply working npm wrappers and add runtime setup and locked install steps to CI.

Provide read-only format:check and lint scripts in app/ that fail on formatting differences and lint warnings. Follow CONTRIBUTING.md for issues, pull requests and documentation. Maintain app/README.md with setup, commands, configuration and API examples and app/RUNBOOK.md with recovery steps.

1. Start with one failing acceptance test. Add schema, reversible migrations and fixtures. Enforce permission and uniqueness rules in the server and database. Validate input, bound request sizes and protect sessions. Keep secrets server-side. Document configuration in .env.example with empty secrets.
2. Connect the first screen to the real API. Prevent duplicate submits. Support keyboard, focus recovery, screen reader feedback and reduced motion. Test narrow and wide layouts, slow requests and errors. Repeat for each scenario. Avoid mock-only success paths.
3. Test critical paths end to end with a real browser against an isolated database. Cover invalid input, authorization boundaries and concurrent updates. Run npm run verify from the root. Investigate failures and rerun. Map each AC to commands and observed results in progress.md. State skipped checks honestly.
4. Add app/Dockerfile, .dockerignore, least-privilege runtime, health endpoint, structured logs without personal data, readiness checks and a CI image smoke test. Add a manually triggered release workflow for the approved target with environment protection, minimal credentials, immutable image references and rollback to a known good version. Keep secrets out of PR jobs. Document backups, restore tests, migration order, alert thresholds and incident owner in app/RUNBOOK.md. Test locally before requesting external deployment.
5. Review the diff against the spec. Report run instructions, evidence, remaining risks, and which deployment actions require permission. Never equate a green build with a working live deployment.
