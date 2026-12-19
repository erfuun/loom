# Contributing

## Issues

Search for duplicates first. Use one issue per problem or outcome. Include a minimal
reproduction for bugs and observable acceptance criteria for changes. Link related
issues and record scope decisions in the review. An issue does not authorize a build
or deployment. Remove credentials, personal data and private logs. Report suspected
vulnerabilities privately to the maintainer.

## Documentation

Update the README in the same pull request when setup, commands, configuration or
user behavior changes. Include a working example and verify it from a clean install.
For API changes document inputs, outputs and errors. For storage or deployment changes
update the runbook with migration, backup, restore and rollback steps. Use synthetic
examples. Reopen scope review for changed requirements. Keep progress out of approved files.

## Pull requests

Use Conventional Commits for changes. Pair feature changes with behavior tests
and an update to the relevant guide. Use a tutorial for learning, a how-to for
a task, reference pages for contracts and explanations for design decisions.
Keep each change focused. Link the issue or explain the motivation. Map acceptance
criteria to tests, include commands and observed results, and identify skipped checks.
Attach before and after screenshots for UI changes. Explain risks and rollback.
Link updated docs or explain why none changed. Commit lockfile updates with dependency
changes. Resolve review feedback and wait for passing CI and a reviewer before merging.
Reviewers should reproduce the main scenario and check the docs against actual behavior.
