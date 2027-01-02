# booking-service

Cloudflare Worker that makes every trusted decision for ticket reservations: availability, fare, seat ownership, ticket recovery, passenger account, loyalty credits and the public top-passengers list. Browsers never write booking data directly. It talks to Firestore through its IAM service identity.

| File                                                 | Responsibility                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `worker.js`                                          | HTTP routes, authentication, caching, error mapping                   |
| `fare.js`                                            | Great-circle distance and the fare formula                            |
| `vatsim.js`                                          | Reads the owner's filed flight plan from the VATSIM feed (15 s cache) |
| `tracker.js`                                         | Follows the owner's flight from the VATSIM feed once a minute (cron)  |
| `account.js`, `loyalty.js`, `ranking.js`             | Passenger account, verified credits and tiers, top three ranking      |
| `ticket-course.js`                                   | What has happened to the flight of a ticket                           |
| `firestore.js`, `google.js`                          | Firestore REST access with transactions; Google token handling        |
| `airport-coordinates.json`, `airport-countries.json` | Reference data for distance and routes                                |
| `wrangler.jsonc`                                     | Worker deployment configuration (no secrets)                          |

Docs: [BOOKING_SERVICE](../docs/BOOKING_SERVICE.md), [ICD](../docs/ICD.md), [RAD](../docs/RAD.md). Tests: `tests/booking*.cjs`, `tests/loyalty.cjs`, `tests/ranking.cjs`, `tests/firestore-security/`. Deploying or changing cloud configuration needs the owner's approval; never commit credentials.

Public cabin availability concurrently reads the live state, timetable and release checklist, reusing the trusted timetable snapshot for signed releases. While the flight binding selects the correct seat generation, the independent settings and visibility reads proceed in parallel. The three-second cache and all eligibility/transaction checks are unchanged (#650).

The deployment module `entrypoint.js` preserves the default Booking fetch/scheduled handlers and exposes only the named `RequestRetentionAck` service-binding entrypoint; it is independently OFF by default and has no public HTTP route. See [retention design and migration](../docs/requests-and-notifications.md).
