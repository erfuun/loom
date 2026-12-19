---
name: web-delivery
description: Interview a product owner, turn a web idea into testable requirements and plan delivery, or resume an existing project.
---
Read AGENTS.md. Reuse any existing brief. If already approved, check the gate and resume at the first unverified criterion.

## Discovery

Ask at most three related questions per turn. Start with an actual person doing one thing. Ask for an example of success and what could go wrong. Infer low-risk defaults and label them. Skip questions the user has answered. Track answers in design/brief.json as nonempty strings with the keys below plus the locale object described under Persian and English.

| Key | Evidence to capture |
| --- | --- |
| goal | outcome and success measure |
| audience | actors, permissions and exclusions |
| journey | first valuable task, from entry through confirmation |
| policy | pricing, eligibility, conflicts or approvals |
| data | visibility, retention, deletion and consent |
| constraints | time, budget, integrations and hosting |
| design | devices, language, visual direction and accessibility |
| excluded | non-goals for this release |

Branch on the business. For bookings, ask whether simultaneous claims queue or fail. For commerce, ask who can issue refunds and whether real money is in scope. For private records, ask who owns each row and who can export it. Explain consequences in plain language. If an answer is missing, write UNRESOLVED and ask. Do not silently select a consequential policy.

## Persian and English

For each new brief include a locale object with nonempty calendar, timezone, digits, pricing, contacts and visibility decisions. Ask for missing answers in the owner's language. Record none only when confirmed inapplicable. For prices record display and storage unit, labels, precision, rounding and conversion. For Iranian contact data confirm required fields, formats and retention. Include Persian and English journeys, localized metadata, RTL and mixed-direction behavior, keyboard and phone tests. Preserve original text and isolate identifiers.

## Review documents

Write design/decisions.md with an ID, options, recommendation, owner response and consequence per decision. Separate assumptions from owner statements. Use stack-research to write design/stack.md.

Write design/spec.md with scope, non-goals, roles, state transitions, data model and constraints, API methods, request/response examples, errors, page states and measurable accessibility/performance goals. Number acceptance scenarios AC-1 onward. Use given/when/then and include denial, retries and concurrent writes where applicable.

Write design/plan.md as a sequence of vertical slices. Map every AC number to code areas, tests, dependencies, completion evidence and rollback. Include migration, CI, deployment target, monitoring and recovery. Run npm run review and follow the owner approval rules in AGENTS.md. On rejection, revise and show exactly what changed.
