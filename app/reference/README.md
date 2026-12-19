# Thread project tracker

Run `npm ci`, `npm test` and `npm start` with Node 24 or 26.
Open http://127.0.0.1:14311. Demo identities are synthetic. Ada manages membership.
Select Sam, filter for In review, then save a private view on the feature release.
Use Jo in a separate browser context to verify isolation. Return to Ada to change assignments.

The local database lives at DB_PATH or tracker.sqlite. Never expose demo identity selection publicly.
Read /api/token to get a CSRF token. Send the same origin and X-CSRF-Token on writes.
POST /api/session with a name, then GET /api/issues?q=review or POST /api/views with name and filter.
A stale version or duplicate name returns 409. An unauthorized edit returns 403.
