# Thread project tracker

Run `npm ci`, `npm test` and `npm start` with Node 24 or 26.
Open http://127.0.0.1:14311. Demo identities are synthetic. Ada manages membership.
Select Sam, filter for In review, then save a private view on the feature release.
Use Jo in a separate browser context to verify isolation. Return to Ada to change assignments.

The local database lives at DB_PATH or tracker.sqlite. Never expose demo identity selection publicly.
Read /api/token to get a CSRF token. Send the same origin and X-CSRF-Token on writes.
POST /api/session with a name, then GET /api/issues?q=review or POST /api/views with name and filter.
A stale version or duplicate name returns 409. An unauthorized edit returns 403.

## Explore the team board

Run `node server.mjs --sample` and open http://127.0.0.1:14312 for 36 synthetic
issues in memory. Restart to reset them. No persistent database is seeded by
this command. Choose Board or List and filter by status. Open a card with Enter,
choose Edit issue to change its status, and return with Escape.
GET /api/issues?q=review&status=Open&offset=0 returns up to 100 matching rows,
alongside status counts across the entire search before status filtering.
Load more extends the visible page. Search text and a status shortcut are
saved separately. Server-side membership and version checks apply to both views.

Board cards announce the assignee once and include an activity count. The count covers edits and comments.
