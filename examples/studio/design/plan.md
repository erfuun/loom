# Implementation and proof

1. AC-3 and AC-2. Define schedule and validation in api.ts. Inject a clock and test the year boundary in test.ts.
2. AC-1. Add the unique insert, POST response and selection form. Run test.ts and booking.spec.ts against isolated databases.
3. Package with scripts/image.sh. Run scripts/smoke.sh to verify durability. For rollback stop the new container and restart the previous image with its original data volume. This demo has no schema upgrades.
