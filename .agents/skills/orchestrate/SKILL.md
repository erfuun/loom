---
name: orchestrate
description: Take a web product from conversation through human review, structured specialist work, repair, browser verification and local delivery using any supported host.
---
Read AGENTS.md. Identify the project ID and use node engine/cli.mjs status ID before resuming. Keep personal data out of IDs and briefs.

For a new site ask about calendars, time zones, digits, pricing units and conversions, Iranian contact fields, retention and page visibility. Never infer currency or data collection from language. Require the product worker to return locale decisions and verify both languages in release evidence.

1. Collect one concise brief and choose a route. In an editor use node engine/cli.mjs new ID handoff "brief". For approved automation replace handoff with the authorized provider. Confirm that the delivery constraints in README.md fit. If they do not, explain the mismatch before proposing a narrower milestone.
2. Run node engine/cli.mjs run ID. When task paths are printed, read only those task.md files. Use the assigned role and schema. Write the JSON result to answer.json in that job directory, without code fences. A single assistant may do this sequentially. If delegated, give each worker exactly one job folder. Never claim separate agents ran when you filled jobs yourself. Run again after the current group completes.
3. At questions, group related decisions in plain language. If more than three, collect answers over multiple conversation turns before recording a single complete reply with node engine/cli.mjs answer ID "answers". Run again. Avoid repeated questions.
4. At review, read the complete scope, summarize decisions, uncertainties, estimated costs, release limits and measurable acceptance criteria. Give the owner the review ID. Wait for an explicit response. Record approval only for an actually approved ID via node engine/cli.mjs approve ID REVIEW_ID "owner alias". For revisions use answer and repeat discovery.
5. Run again. Inspect events.jsonl when interrupted. A blocked stage means the repair allowance is exhausted. Explain the failed evidence and obtain a revised scope or fix the tool environment. Never silently switch providers.
6. At ready inspect evidence.json and screenshots. Check visual hierarchy, small screens, contrast, keyboard order, error messages and actual usability. If needed, reopen with answer. Export to a new directory. Offer a local deployment and explain its data isolation. External delivery is a distinct decision.
