# Reservation service deployment

The booking implementation for Issue #74 uses a Cloudflare Worker and the existing Firebase Auth and Firestore project. The static site reads `booking-config.json`. Its `apiBase` is null until a tested Worker is configured. Do not place service account credentials in source control.

The Worker and reviewed Firestore rules were deployed after owner authorization. An unauthenticated production `/availability` request returned `409 closed`, confirming service access to the current flight record while no eligible flight was present. The public `apiBase` remains unset pending a real eligible-flight browser acceptance. Issue #71 extends this Worker and rules on a separate branch; that revision requires its own deployment after review.

## Configuration

1. Configure a dedicated Google service account scoped to the project's Firestore document access and put its email and private key in Cloudflare Worker secrets `BOOKING_SERVICE_EMAIL` and `BOOKING_SERVICE_PRIVATE_KEY`. Set `FIREBASE_WEB_API_KEY` as a Worker secret. `WHERE2FLY_KEY`, the key of where2fly for the choice of a route (DA-FR-215), is an optional secret: without it only this search is off. Keep `FIREBASE_PROJECT` and the exact `BOOKING_ORIGINS` in the Worker configuration.
2. Apply reviewed `firestore.rules` and indexes through the normal approved deployment workflow. The new reservation collections deny all Firebase client reads and writes. The Worker service identity uses Firestore IAM.
3. Deploy the Worker from `booking-service/` after separate owner authorization and verify that the Worker responds to `/availability` for an eligible test flight. Configure the public HTTPS Worker URL in `booking-config.json` in a dedicated release PR. Confirm the full browser flow with test identities and a real eligible flight before enabling public use.
4. Verify same-seat and same-account conflicts, an ambiguous network retry, taxi-out cutoff, direct ticket access by another identity, and optional email cleanup. The daily cleanup job removes expired contact records in batches. Monitor it for a backlog.

Firestore's free quota allows the existing database to be used without enabling billing. Scheduled cleanup uses ordinary reads and deletes, not billed Firestore TTL. [Firestore pricing](https://firebase.google.com/docs/firestore/pricing), [Firestore REST authentication](https://firebase.google.com/docs/firestore/use-rest-api).

## Privacy and deletion

The confirmation stores a private ticket containing the passenger display name and an optional email in a separate contact record. The contact record expires after 30 days. The authenticated POST /data-removal endpoint requires explicit confirmation and removes the owner's tickets, contact records, operation records and account flight locks in bounded batches. An account marker blocks confirmations during removal. Retry an interrupted deletion until it completes. A seat lock holds the seat, the public name of the ticket and the account it belongs to; `/availability` gives out the name only (DA-FR-178). Removal erases the name and the account from the seat, which stays occupied through the flight. The booking page provides an explicit checkbox and removal button. Adapter, browser and isolated Firestore transaction fixtures cover the procedure.

## Rollback

Return `booking-config.json` to a null API base in a new PR to disable new reservations. Keep existing private tickets accessible through a tested owner retrieval path during recovery. Do not drop the reservation collections while references exist.

## Enabled for the public site (2026-12-21)

On 2026-12-21 the owner authorised deployment. The Worker `denis-aviation-booking` was deployed from `main` (version 4.1.0 code) with `wrangler deploy` from `booking-service/`; the existing secrets stayed in place. Unauthenticated checks after the deployment: `/availability` returns `409 closed` (no eligible flight), `/leaderboard` returns an empty list, `/flight-manual` returns `{}`, and `/account`, `/account/consent` and `/admin/manifest` return `401`. The public `apiBase` now points to the Worker, so the account page, booking, the Top 3 and the administrator panel can reach it. Rollback: set `apiBase` back to `null` in a new PR; existing tickets and collections stay.

## Upcoming aircraft in the administrator's manifest

`GET /admin/manifest?view=upcoming` returns the current VATSIM manifest when applicable and the
upcoming scheduled and published manifests in departure order, including flights without tickets.
The planner and manifest both require an active booking reference and an existing, non-cancelled ticket.
The same route assignment is represented once when the live flight and the schedule use different IDs.
The endpoint uses the existing `passengers` right; the `open` flag is false for staff. The existing
current-flight and single-flight requests keep their response format. Deploy the Worker before serving
the updated administrator page.

Manual completion closes a flight and starts crediting immediately, including when its recorded arrival is still in the future. The recorded arrival determines the flight duration. The existing credit queue retries interrupted credits without duplicating them. After ten failures it retains the unfinished flight, rotates behind other pending flights or waits five minutes before retrying. Removal checks eligible tickets against journeys and restores previously discarded jobs before deleting the planner record. A completed flight whose planned and observed IDs differ retains the observed ID in `reservationFlights/{plannedId}.completedFlight`; this private association preserves subsequent account reconciliation and owner review. No existing earned or reversed journey is rewritten.

## Purchased cabin

`GET /account/cabin?flight=<ticket-flight-id>` checks the signed-in passenger's current flight lock,
ticket and occupied seat. It returns seat identifiers, the passenger's own seat and the names
permitted for the scheme. The booking action displays the 2.13 notice in RU/EN/IT and records the explicit `cabinPolicy: "2.13"` marker on the newly issued ticket and private seat. After sales close, that marker permits the ticket display name on hover, focus or tap within the existing ticket-holder access gate. A 2.12 booking (including an old client) keeps only initials after cutoff; earlier opt-in/unnamed tickets retain their choice. Account policy acceptance alone never upgrades an earlier ticket. An aircraft replacement preserves the original marker, not the current policy. Hidden and anonymous occupied seats stay visible without identity.
Cancelled and completed flights stop serving the scheme. Deploy the booking Worker before
publishing the booking page that requests this route.

## Independent minute operations (#527)

The scheduler attempts the VATSIM feed and tracker, then reconciles the planner from persisted evidence even if the feed fails (no expiry of an unobserved departure). Once the planner succeeds, credit processing runs independently of the feed. A failed credit does not suppress fleet settlement, the flight log or a valid track update. The flight log still waits for the planner and fleet so that route associations, passenger counts and aircraft registration are not frozen from incomplete data. Track recording requires a valid observation; fleet settlement may rely on a recorded arrival without assigning a new aircraft from uncertain evidence. The failed run reports only stage names; the next scheduled run retries. No claim is made about CPU consumption or live delivery from the synthetic tests.

## Stable passenger identity (#531)

The reservation transaction sets the profile name on the first successful own-ticket purchase, if missing. The chosen or existing name is used in the ticket snapshot and private seat record. A subsequent conflicting submitted name is refused with `409 profileName`; the client reloads the account. `POST /account/profile` with `{ action: "rename", nickname }` explicitly changes the public profile and future tickets. The former unflagged implicit request may only confirm an identical existing name. Previously issued ticket names, contacts and credits are not rewritten. Existing operation fingerprints remain valid for retries after renaming.

## Indexed booking reads (#535)

The manifest, planner ticket counts, flight log and completion-credit jobs query the indexed booking `flight` field rather than listing the historical collection. A query covers at most 30 distinct flight IDs, with a document-name cursor and up to 100 results per page. Missing cancellation flags remain active. The minute credit job reads up to four active references per group (three to process and one lookahead), preserving ordering, retries and the continuation cursor. Manual completion still attempts every eligible reference. No new composite index or paid service is introduced. Actual Firestore consumption depends on matching pages, cancellation density and the number of aliases; measure usage separately after deployment.

## Minute read budget (#538)

The initial minute-task read still uses one batch for the five shared documents (DA-NFR-011). After a transaction the read cache is invalidated as before. Later stages narrow the next batch to the documents they can still use: when planning fails, only fleet, current flight and schedule are needed; without recording, the log does not need the current flight; the final track recording needs only the current flight. A narrowed batch keeps the original response indices valid, and an unexpected outside read remains direct. Failures are not cached. This avoids needless document reads without introducing extra normal-stage batch requests or stale pre-transaction values.

## Ticket ownership on flight cards

The authenticated `GET /account/ownership` takes one to 30 repeated `flight` parameters. It reads the caller's account record and the schedule, then queries that account's ticket collection by indexed flight ID. The response contains only the requested IDs for which the caller holds a valid ticket, including schedule aliases for observed flights. The booking form combines overlapping account refreshes and rechecks once if a ticket change arrives during a read. Seat occupancy refreshes every 15 seconds while the cabin map or active draft ticket is visible (DA-FR-164). Offscreen polling pauses; returning to either view refreshes immediately if the current flight’s last successful availability is at least 15 seconds old, with in-flight reads coalesced. Explicit opening and authoritative reservation checks are unchanged. Browsers without IntersectionObserver retain the original timer.

The regression fixture has 253 stored tickets. A lookup for a schedule alias and a cancelled flight matches two ticket documents and reads the account and schedule documents. Real daily consumption also depends on traffic, matching tickets and other Firestore clients. Compare full quota periods in Firebase Usage after deploying the Worker and site.

## Booking Worker diagnostics (#541)

`GET /version` responds with the independent Booking Worker build (package version and diagnostics contract revision); it does not authenticate, connect to Firestore or consume document reads. It identifies the version from which that Worker was built, not the current website version or a guarantee of deployment. `GET /admin/health` requires the existing verified owner identity before connecting to Firestore. It performs one current-flight document read, never returns the document and does not write; a missing flight is a valid read. It reports whether the read works and, if not, an allowlisted provider, HTTP status and code. Do not poll this owner endpoint.

Existing public error bodies/status codes remain unchanged. On a Firestore HTTP 429 or RESOURCE_EXHAUSTED response only, the generic 503 includes `X-Booking-Failure: capacity`. This indicates a capacity error, not proof of daily quota exhaustion; check the provider's [quota dashboard and REST codes](https://firebase.google.com/docs/firestore/use-rest-api). Other errors remain generic. Unexpected API/minute-job failures and failed credit batches emit a structured console warning with fixed stage, provider, allowed status/code and event; no message, stack, user ID, token, URL, request field, document or payload is logged by the diagnostic helper. The existing credit retry and failure prerequisites remain. The [Worker logs](https://developers.cloudflare.com/workers/runtime-apis/console/) can show these warnings if available; observability configuration and production deployment are separate owner decisions.

## Read consumption metrics (#652)

The booking Worker emits one structured `booking-firestore-reads` console entry per invocation that attempts Firestore reads, grouped by allowlisted API operation or minute/purge stage. `requests` counts physical REST read attempts (including pages and retried transaction reads); `documents` counts returned documents; `estimatedReads` counts successful reads, including missing documents, requested batch documents and at least one per query/list page; `failed` counts failed read attempts separately. The estimate excludes index-entry billing, unsuccessful requests whose server-side work is unknown, and other Firestore clients. The initial shared minute batch is attributed to the stage that initiated it; subsequent cache hits consume no request. No extra Firestore reads/writes, schema, cache or booking behavior changes. No credentials, paths, query strings, IDs or document values appear in the meter. Use `wrangler tail` for the separate booking Worker and aggregate entries by operation/stage, comparing against full Pacific-day Firebase quota totals. This is diagnostic evidence, not an invoice or a measured daily reduction.

## Completion credit progress (#544)

`GET /admin/credit-status?flight=<completed-planner-id>` is owner-only and read-only. It uses the planner's observed flight association, indexed valid booking references for the two IDs and batched reads of the existing journey for each distinct ticket account. A stored credited or reversed journey takes precedence over current eligibility, an eligible account without a journey is pending, and ineligible accounts or unexpected existing journey states are separate. Legacy duplicate tickets do not double count an account. Missing/cancelled or mismatched index tickets are excluded. The response is aggregate and includes the time checked, queue state, failed attempts, next retry when known and lower bound in three-reference minute batches when queued, never a promised completion time. No private names, references or account IDs are returned. The admin completed-flight row checks once after a successful manual completion or on the **Credit status** button; regular planner refreshes do not fetch credit progress. The status UI requires the updated separate booking Worker to answer.

## Owner monitoring (#700)

The owner-only Admin → Monitoring panel checks the public Booking version, the existing owner health probe (one document read), VATSIM feed freshness and the separate notifier status independently on entry and manual refresh. Opening monitoring directly does not initialize unrelated admin data loaders or gate listeners; the normal admin startup resumes when leaving it. No monitoring interval or scheduled job is added. A capacity response means Firestore rejected a request (429 or RESOURCE_EXHAUSTED); it is not proof the free daily quota is exhausted. No data, stale data and confirmed zero remain distinct.

The default-disabled `MONITORING_QUOTA_METRICS` opt-in uses the existing Booking service identity with a separate read-only Monitoring OAuth token, never the datastore token. It requires the already-enabled Monitoring API and existing `monitoring.timeSeries.list` permission. No IAM, billing or cloud changes are made. When separately authorized, three fixed time-series queries select one metric each for the project's default database, five-minute aligned DELTA document read/write/delete operations, bounded to 300 points and no page traversal. The UTC instants for the Pacific-day boundary account for daylight saving; the latest four minutes are excluded for metric visibility delay. Empty/incomplete/malformed results cannot become a fabricated zero. Partial returned series are labelled partial; forecast is displayed only with contiguous observed buckets for at least one hour, extrapolating the current rate to reset. Free-tier references (50,000 reads, 20,000 writes/deletes) are not billed quota counters; index reads and other billing details can differ. See [Firestore quotas](https://docs.cloud.google.com/firestore/quotas), [metric definitions](https://docs.cloud.google.com/monitoring/api/metrics_gcp_d_h), [timeSeries.list](https://docs.cloud.google.com/monitoring/api/ref_v3/rest/v3/projects.timeSeries/list), [Monitoring API pricing](https://cloud.google.com/products/observability/pricing).

The optional details button becomes available only following a successful health check, and reads the single existing credit queue document and at most ten recent audit records via indexed `at DESC` query projected to action/time. No collection scan, account IDs, targets, reasons, flight identifiers or raw error payloads. If the credit queue read fails the audit query is skipped. Queue attempts/next retry are not aggregate passenger or refund error counts. The existing per-flight credit diagnostic remains available; refunds and historic failure metrics are not inferred from unrelated data.

### Brevo email monitoring (#704)

The same authenticated notifier health request reads its existing bounded email queue and the last recorded provider acceptance (including the service letter), not delivery. It makes one independent six-second, no-redirect account GET using the server-only existing Brevo key. Only an unambiguous numeric free-plan email sending credit is returned, with the reference free allowance of 300 emails/day; the provider's reported credits are not assumed to be the remaining daily limit. Neither account identity nor relay, automation or raw response information leaves the notifier. Missing/unavailable metrics remain unknown. No Firestore operation or extra polling is introduced. See [Brevo account API](https://developers.brevo.com/reference/get-account).

An actual email refusal records at most one latest sanitized HTTP/network error per sending batch or service-letter attempt, using bounded status-specific markers in the existing D1 sent-notices table. Diagnostic write failure is ignored and does not change delivery/retry semantics. Idle ticks do not write error markers. The newest recorded error is visible only to the owner; absence of a marker is not evidence that no failure occurred.
