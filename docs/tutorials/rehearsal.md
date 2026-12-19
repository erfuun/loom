# Try an issue from scope to repair

Start the [workspace](../../app/README.md). Select issue 42 in Local rehearsal.
Read the scope and submit it. The approval button here belongs to the isolated
fixture. Review the digest, approve, create a worktree and run checks.
The first commit deliberately leaks a synthetic saved filter to another account.
Inspect the failing AC-14 assertion and browser failure. Begin repair, run checks
again and compare the two commits and evidence. Publication stays disabled locally.

For a repeatable isolated run use `npm run rehearsal` at the root.
Inspect test-results/rehearsal/checks.json. The rollback drill creates its own
temporary Docker volume, probes both revisions, and removes the test resources.
It leaves built images available for inspection. No remote issue or PR is created.
