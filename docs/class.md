# Classroom demonstration

**Question for the class** — What happens when two students reserve the same radio booth at the same time?

1. Run npm run showcase. Explain that the example is scripted to make the lesson repeatable. The build and browser checks run on the computer.
2. Open the printed project folder. In scope.json find the owner's decision to reject duplicates. Trace it through AC-1, the database primary key in server/api.ts, the HTTP 409 response and the visible error.
3. Find repair-needed in events.jsonl. The first candidate lacks a health route. Inspect the replacement in the repair job and the subsequent review. Compare the two browser sizes in the PNG files.
4. Run npm run demo. Visit http://127.0.0.1:3000 in two tabs. Select the same hour twice before confirming. One reservation succeeds. The other tab must refresh availability and cannot submit the taken hour. Stop with Ctrl+C.
5. Run npm test. Show the interrupted-job test, the altered scope test and the bounded repair test. Explain why a passing test suite cannot substitute for choosing the right business policy.
6. Start a separate real project with npm start. Propose a different business, such as a student equipment loan service. Ask who can approve a loan, what happens when an item is overdue and whether deposits are allowed. Show the research evidence before approving anything.

## Evaluation rubric

| Points | Demonstration |
| --- | --- |
| 20 | Business ambiguity becomes a specific owner decision, with consequences and alternatives |
| 15 | Current technical evidence and a justified stack, including compatibility and cost |
| 20 | Scoped parallel work, transparent routing and recoverable failures |
| 20 | Working interface, API and persistence, including negative scenarios |
| 15 | Automated checks, browser evidence and an honest account of what remains untested |
| 10 | Reproducible packaging, deployment approval and rollback |

For the optional manual exercise, run npm run interview and use the web-delivery and ship-web skills. The manual path uses design/ and app/. It is separate from the controller and demonstrates how review hashes work without launching worker processes.
