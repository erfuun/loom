# Connect a private tracker repository

Run `gh auth status` and check the active github.com identity. Verify numeric IDs
with `gh api user --jq .id` and `gh api repos/OWNER/REPO --jq .id`.
Create .loom/workspace/repo.json outside Git. Use this example with your own IDs.

```json
{"name":"team/tracker","login":"maintainer","actor":123,"owner":123,"id":456,"writes":false,"checkout":"/local/path/to/tracker"}
```

Restart the console. Select the repository and import an issue. The adapter
requires a private non-fork and a matching CLI user. A developer needs a trusted
local checkout with the exact HTTPS origin and current default branch checked out.
The current check runner targets the standalone Thread project layout at the
repository root. Keep other repositories read-only. Never point it at production.

Before enabling writes confirm sandbox permission, charges and branch rules.
Require a current independent review and required checks on GitHub too.
The console previews publication, merge and local activation independently.
Do not enable writes on the Loom source repository for the tracker exercise.
GitHub remains authoritative for review conversations. If review data or checks
are incomplete, use GitHub to reconcile them before trying again.
