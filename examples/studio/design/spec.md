# Studio 04

GET /api/slots returns eight UTC hours for tomorrow, starting at 09:00, as objects with slot and available. POST /api/bookings accepts JSON with a slot from that list. Store just the UTC timestamp as the primary key. Show the selected hour before confirmation, disable in-flight actions and announce the result.

- AC-1. Given two visitors selecting the same hour, when both confirm, one receives 201 and the other 409. The loser sees a message and the taken button becomes disabled.
- AC-2. Given an invalid or expired timestamp, when submitted, reject with 400 and leave availability unchanged.
- AC-3. Given a change of UTC date, when availability is requested, return tomorrow's eight slots even across New Year.
