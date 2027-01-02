# Telegram notifications for flight requests

This is a separate scheduled Cloudflare Worker; the GitHub Pages site and Firestore security rules are not changed. Every five minutes it queries Firestore for applications after a persisted `(createdAt, document name)` cursor and sends one message with its details per application. It does not filter on request status. The same chat receives one ticket-count summary per flight during the 30-minute pre-departure window, including zero tickets, without passenger identities or seats (DA-FR-310); the owner’s existing email/push preference also applies. Passenger receipts remain immediate. Every message is a photo from `assets/notices/` with words and one button (DA-FR-311).

## Last observed deployment status

The Worker is deployed together with the site after each merge. The owner confirmed on
21 December 2026 that new requests arrive in Telegram with their details (issue #66, closed).
The error `Missing Worker configuration` of 29 October 2026 is history. The separate
[browser alert](../docs/requests-and-notifications.md#оповещение-на-сайте) works only while
the administrator's request page is open.

## Security and setup prerequisites

- Use a Workers **Free** account and a D1 database; do not upgrade to a paid plan if you want to avoid charges.
- Create a Telegram bot with BotFather and start a private chat with it. Keep the token private. Obtain your numeric chat ID securely and configure the ID and token as Worker **secrets**.
- Create a dedicated Google Cloud service account in `denis-komarov---aviation` and give it `Cloud Datastore Viewer` (`roles/datastore.viewer`), not Owner, Editor or a write role. This predefined role is project-wide and permits reading Firestore data in the project; it is not restricted to the `flightRequests` collection. Server credentials use IAM and bypass Firestore Security Rules. Treat the JSON key as highly sensitive. Do not share it in chat or commit it to GitHub. If organization policy prevents service-account key creation, stop and select a different authentication approach; do not weaken the policy just to proceed.
- Store the complete service-account JSON as a secret named `GOOGLE_SERVICE_ACCOUNT`, the bot token as `TELEGRAM_BOT_TOKEN`, and the destination ID as `TELEGRAM_CHAT_ID`. Create or paste secrets directly in Cloudflare's dashboard or using Wrangler secrets; never put values in `wrangler.jsonc`, Worker source code, GitHub, screenshots or logs.

## Deployment: one Worker with the site

The notifier and the static site are **one Cloudflare Worker named `denis-aviation`**. Workers Builds
deploys the repository's root `wrangler.jsonc` on every push to `main`; that file therefore declares the notifier entry point
(`telegram-notifier/worker.js`), the cron, the D1 binding and the VAPID variable next to the site assets (Issue 125). Secrets stay in
Cloudflare and survive deployments. Before this change the root file declared only the assets, so each site deployment replaced the
notifier and every cron run failed. **Do not run `wrangler deploy` from this directory for the live Worker**: it would replace the site
assets. Keep `wrangler.jsonc` here identical in name, cron, D1 and variables to the root file (`tests/wrangler-config.cjs` checks it).

## Deploy using Wrangler (standalone installation only)

Run the following from the `telegram-notifier` directory after authenticating Wrangler
in the correct Cloudflare account. The tracked `wrangler.jsonc` already names the existing
Worker and database. Do not create a second database or reset existing state just to
redeploy the Worker.

1. For a **new** installation only, create a D1 database with `npx wrangler d1 create denis-aviation-notifier` and configure its returned ID and the `DB` binding in `wrangler.jsonc`. For the existing installation, use its configured database.
2. For a **new** database only, run `npx wrangler d1 execute denis-aviation-notifier --remote --file schema.sql`. This establishes the initial cursor at that moment. Existing applications from before initialization are not notified. Preserve the existing database and state when debugging or redeploying.
3. Deploy the Worker with `npx wrangler deploy`, then add the three secrets via **Workers & Pages → your Worker → Settings → Variables and Secrets → Add → Secret**. Deploy the changes. Until secrets are configured, scheduled runs fail safely. The cron is already configured at five-minute intervals.
4. Watch the scheduled invocation logs for errors. Test using a dedicated, authorized test application and confirm that the private Telegram chat receives a message. This project must not claim successful delivery until this end-to-end test passes.

The Worker processes up to ten applications per run; a backlog drains over subsequent runs. Firestore and Cloudflare D1 free limits are shared across project/account usage. If a free quota is exhausted, runs fail until quota resets; later invocations retry from the saved cursor. A Google service-account JSON key and Telegram bot token are long-lived secrets: restrict account access, rotate or revoke compromised credentials and remove downloaded copies after storing them safely.

## Reliability

The cursor advances only after Telegram accepts each message. The D1 lease prevents simultaneous normal scheduled runs. If Telegram accepts a message but the following database write fails, the retry may send a duplicate; exactly-once delivery cannot be guaranteed. A delayed or failed run may postpone a notification. The Worker exposes no HTTP handler and never changes request statuses.

## Troubleshooting

- `Missing Worker configuration`: at least one of `DB`, `GOOGLE_SERVICE_ACCOUNT`,
  `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` was absent or empty in that invocation.
  In the updated Worker, the error lists the missing binding names, never their values.
  Older deployed versions may omit the names. Check the D1 binding, the names and the
  active deployed version. Do not print or share secret values.
- `Invalid service account configuration`: the received value is not valid JSON or lacks
  the expected service-account type, email or private key. Store the entire JSON key as
  the `GOOGLE_SERVICE_ACCOUNT` secret; do not expose it in logs or screenshots.
- `Invalid service account private key`: the private key in that JSON could not be
  decoded or imported. Check the stored JSON privately; never include it in a support
  request or a log.
- `Notification state is not initialized`: the Worker could not find its state row in D1.
  Verify the binding points to the intended existing database before taking any action
  on the state.
- A Google, Firestore or Telegram request error is a later-stage failure. Use the latest
  status code and configuration to diagnose it; a successful build alone does not
  establish that an authenticated read or a Telegram send worked.

## Messages to the bot (#456)

Telegram sends every message of the bot to `/telegram/update` of this Worker. The scheduled run
checks this webhook and sets it when it is missing or has failed within ten minutes; no manual step
is needed. The secret word of the webhook is a SHA-256 digest made from `TELEGRAM_BOT_TOKEN`, so
there is no second secret, and a request without it gets 403.

Rollback: an older version of this Worker reads the messages with `getUpdates`, which Telegram
refuses with 409 while a webhook is set. After such a rollback the owner calls `deleteWebhook` of
the Bot API once with the bot token (in private, never in an issue or a log). Notices are delivered in
both cases; only connecting a chat and `/stop` wait for this step.

### Firestore read diagnostics

Each scheduled lane logs one JSON aggregate (`notifier_firestore_reads`) on completion or failure.
The owner request cursor (`owner_requests`) and shared notification scan (`notification_scan`),
even when concurrent, have independent meters. These count only existing Firestore responses:
attempts, raw returned documents before filtering, empty queries, missing documents, failed reads,
and `minimumSuccessfulReadEstimate` (returned documents, or at least one per successful empty
query). Missing/failed requests are counted separately. No document paths, IDs, contacts,
payloads or credentials are logged, and no new Firestore or D1 operation is made.

This is a low-cost diagnostic estimate, not the actual Firebase bill: index-entry reads,
missing or failed requests and other project clients are not represented in the estimate.
Compare the aggregate with the Firebase usage/billing dashboard before changing query behavior.
The 5-minute cron, cursor, 30-minute summary window, retry and delivery behavior are unchanged.

When the owner Telegram chat is the only active destination, the shared scan skips the recent and
rotating request queries and their message checks. Its saved rotation cursor is left unchanged, so
when a subscriber joins, the next normal cron resumes from that cursor. Flight and purchase-summary
scans, flight notices, queue delivery, and the independent owner request cursor still run normally.


### Request event shadow observer (off by default)

Phase 2A (issue #669) is an independent scheduled observation task, not a notification
dispatcher. It runs only with `REQUEST_EVENT_SCAN_SHADOW` set to the exact string
`true` and an explicitly approved UTC `REQUEST_EVENT_SCAN_FROM` epoch. Both are absent
by default. It records only immutable event references, raw timestamps and kinds in
the private `request_event_shadow_outbox` table, with a leased atomic cursor in
`request_event_shadow_scan`. See [the design and limits](../docs/requests-and-notifications.md#shadow-request-event-reader-phase-2a-issue-669).
No existing queue, delivery, subscriber or flight summary depends on the observer.
The SQLite-backed regression is `node tests/request-event-scan.cjs` from repository
root; it is not proof of production D1 execution or end-to-end notification delivery.


Issue #672 adds private, aggregate `shadow` diagnostics to the existing
`notifier_firestore_reads` log (lane `request_event_shadow`). Compare returned,
validated and acknowledged committed counts with the D1 insert/replay metadata and
cursor-advance flag. An empty scanner run reports zero documents; a failed/no query
reports null queried. Unacknowledged batches report null commit counts, not a
confirmed rollback; lease contention and a known failed CAS are separately labelled.
The log contains no document names, epochs or raw errors and requires no new database
operations/configuration. It proves observation only, never provider delivery.

Owner health includes optional observed queued-delivery statistics (#715), one fixed daily aggregate per channel and one sampled scan status, initialized lazily by the notifier. No per-message traces, additional provider/Firestore operations, or history. Empty batches add no aggregate writes; a missing/failed diagnostic does not change delivery semantics. Direct owner requests and service/test sends are deliberately excluded.
