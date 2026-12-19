# Why Loom verifies changes twice

A developer checks a proposed commit. The merged commit may have different contents,
so packaging requires another check against the merge result. A scope decision,
a reviewer approval and an operator's release confirmation each have different
subjects. Keep evidence from failed attempts alongside repairs.

```mermaid
flowchart LR
  Issue --> Scope --> Approval --> Worktree --> Checks
  Checks -->|failure| Repair --> Checks
  Checks -->|pass| PR --> Review --> Merge --> Verification --> Release
  Release -->|incident| Previous
```

The [Python plugin](https://github.com/erfuun/python-web-stack) informed Loom's
changed-file feature checks, behavior-first tests and documentation layout.
Use Conventional Commits such as `feat: add saved views` and `fix: isolate views`.
Keep instructions, reference material, tutorials and explanations separate.
Use real storage and browser behavior for local tests. Substitute the GitHub API
only at the external boundary and label that evidence separately.
