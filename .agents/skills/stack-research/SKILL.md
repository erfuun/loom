---
name: stack-research
description: Check current stable versions, official documentation, design patterns, support and compatibility before choosing a web stack.
---
Start with deployment limits, team experience, SEO, offline needs, authentication, expected traffic and data durability. Compare two viable approaches on the same criteria. Prefer the smallest supported set that meets the requirements.

1. Check the date. Read current official runtime support schedules, framework release and migration notes, hosting limits and relevant security notices. Use links such as https://nodejs.org/en/about/previous-releases and the selected framework's own documentation. Check model availability and price with the provider only if the product needs AI. Never choose a model from memory.
2. Query each candidate with npm view PACKAGE dist-tags.latest engines peerDependencies deprecated --json and npm view PACKAGE@VERSION version. Check for prereleases, incompatible peers and end-of-life runtimes. Inspect package origin before installing. Prefer current stable compatible releases. Record any deliberate lag. For other ecosystems use their native registry and lockfile.
3. For the interface, inspect current primary design guidance for the relevant device and workflow, https://www.w3.org/TR/WCAG22/ and browser support on MDN. Pick a visual hierarchy, typography, spacing, colors, focus states and responsive behavior suited to the audience. Sketch the critical screen and its empty, loading, error and success states. Check with the owner if brand or user behavior would change.
4. In design/stack.md record the date, source URLs, observed versions, alternatives, tradeoffs, estimated costs with assumptions, compatibility evidence, visual direction and upgrade strategy. If sources are unreachable, label unverified claims and leave consequential gaps UNRESOLVED. Never present stale data as current.
5. After approval install exact direct versions, commit lockfiles, check clean installation, run audit and tests. Recheck before release and on upgrades. Avoid automatic force fixes.
