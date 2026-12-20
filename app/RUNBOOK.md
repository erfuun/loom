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

## AI project recovery

The default console shares .loom/ID with the CLI. A custom LOOM_HOME uses
LOOM_HOME/projects for isolation. Back up the full project directory after
runs stop, including state.json, dashboard.json, jobs, events, builds and
visual evidence. Treat snapshots as private. Restore to the same path to
preserve absolute artifact references. No destructive migration is required.
Existing projects acquire dashboard metadata on first mutation.

If an operation was interrupted, check the last events and actual Docker
container status before retrying. A running project cannot accept another
writer. Wait for the operator's process to exit. A lock whose process is
gone is reclaimed on the next command. Do not discard active locks.
Rollback restarts the previous local container with its own volume and
checks health. Keep both volumes until recovery is confirmed. Data entered
in the replacement volume is retained there and is not merged automatically.
A failed restore attempts to restart the current container. Record the
operator and reason, then inspect the local release events.
