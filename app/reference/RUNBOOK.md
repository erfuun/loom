# Local recovery

Stop the service before copying the SQLite file to a dated backup. Restore into a new
volume and start with DB_PATH pointing at the copy. Check /health and verify issue and
comment counts against the original before switching traffic. Both releases support
schema 1. Rollback selects the prior image without deleting the saved views table.
Record the operator, reason and any failed health probes.

The additive requests table stores replay results with the SQLite database.
Keep it with the issue history through backup and restore. After restore, retry
a synthetic write with its original key and verify the event count is unchanged.
Startup creates the status_views table alongside existing saved views. Back up and
restore both in the same SQLite file. Existing views remain text searches because
their original filter type was never recorded. Re-save a status filter to use exact
matching. Older builds read its value as text. Keep the table on rollback and verify
a saved search and a status filter after upgrading again.

Rebuild the browser bundle before launching the service from source.
