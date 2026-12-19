# Local operator runbook

The workstation operator owns incidents. Monitor /health and /ready plus the job
timeline. Pause new work on a failed probe, low disk, unexpected account, duplicate
operation, checks exceeding three minutes or a GitHub rate limit. Check Docker
availability and free disk with docker system df. Do not paste credentials in logs.

## Backup and migration

Stop the console and tracker after jobs finish. Back up .loom/workspace,
tracker.sqlite and the relevant Git checkout together. Keep backups private and
expire copies containing logs within 30 days. Restore into a new directory, point
LOOM_HOME and DB_PATH at the copies, and verify issue counts, history, approvals
and a tracker login before resuming. Git worktrees store absolute paths. When
relocating, inspect git worktree list and repair their references first.
Version 1 adds tables on an empty database. Back up before upgrade, run additive
migrations, check compatibility, then switch the application. Restore the preflight
copy to an isolated path if migration fails. Avoid destructive downgrades.

## Recovery

After interruption inspect the operation, branch, HEAD, open PRs and deployments.
Reconcile remote writes before retrying with a new key. The console marks unfinished
jobs interrupted. Repeating publish searches for the existing branch PR first.
Never retry a merge whose result is uncertain until the remote state is verified.

For emergency rollback record the incident reason and confirm the earlier verified
image. Verify /health, tracker records and release history. Schema 1 is shared
between the reference versions. Preserve the volume. A failed health probe tries
to restart the last running container. If it also fails, stop promotion and recover
from a verified copy. Keep stopped containers until recovery is complete.

Run the rehearsal only on a trusted Docker host. Test containers use private
synthetic data. Logs expire at startup and daily. A project record deletion does
not erase Git checkouts, third-party records or separate operator backups.
