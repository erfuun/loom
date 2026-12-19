# Decisions for the rebuild

## Owner decisions

| ID | Options and recommendation | Owner response | Consequence |
| --- | --- | --- | --- |
| D1 | Expand Studio or rebuild Loom with a substantial reference app. Recommend the rebuild. | Rebuild Loom. Prove issue through rollback. | Preserve Studio independently. Exercise actual development and recovery. |
| D2 | Simulated PRs or live private repositories. Initially proposed local simulation. | Real GitHub integration and PRs. | A private sandbox, permissions and a second human reviewer are needed to prove the live path. |
| D3 | Dedicated GitHub App or operator CLI. Initially proposed an App for narrower credentials. | GitHub CLI and explicit allowlist. Keep code local. | Verify account and repository on every privileged operation. The CLI account may hold broader rights than Loom. |
| D4 | Single approver or separate scope and merge gates. Recommend separate gates. | Approve scope before coding and require independent review before merge. | Scope is versioned. Changing the PR head invalidates review evidence. |
| D5 | Local or staging rollback. Recommend local verified releases. | Local, preserve data and Git history, record operator and reason. | Require backward-compatible schema and an earlier healthy artifact. |
| D6 | Immediate log disposal or 30 days. Recommend 30 days for diagnosis. | Redacted logs for 30 days, links, decisions and releases until project deletion. Leave GitHub history intact. | Purge local expired logs on startup and daily. Deletion never closes remote issues or PRs. |

## Recommendations submitted for review

| ID | Options | Recommendation and consequence | Status |
| --- | --- | --- | --- |
| D7 | Project tracker or another booking example | A separate project tracker with per-user saved filters exercises access, concurrency and migrations. | Proposed |
| D8 | Shared hosted service or local operator console | Loopback console on a trusted workstation. Configure owner and operator GitHub IDs per repo. Reviewers act through GitHub. No shared server login. | Proposed |
| D9 | Unrestricted shell automation or constrained local handoff | Allow local editor changes in isolated worktrees. Run reviewed checks inside disposable containers with no credentials. No automatic AI uploads. | Proposed |
| D10 | One approval for all writes or specific confirmations | Preview and confirm each remote write and local deployment. No permission to spend, publish or modify a repository is included in design approval. | Proposed |
