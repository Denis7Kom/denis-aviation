# SkyClub 2.0 wallet migration

The migration is additive. Run the initial snapshot and re-run it with Firestore Emulator fixtures. The normal account reconciliation and first new credit can initialize a wallet atomically. The optional bulk script is restricted to an explicitly identified local emulator.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 node firestore-migrations/skyclub-2.mjs
FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 node firestore-migrations/skyclub-2.mjs --apply
```

The first invocation only reports aggregate totals. The second creates missing wallets and opening journal entries for users with a profile. No customer fields or identifiers are logged.

1. Record counts of active, reversed and cancelled journeys and the distribution of durations, existing points and opening XP. Investigate duplicate logical flights or missing durations before applying. Preserve journey records, flight history, pilot hours and ticket references.
2. Run the first account initialization at the same time as an award. Compare total credited time and every balance and XP total after repeating both operations. A manual completion without an observed start uses the trusted planned estimate or filed duration captured with the flight.
3. Run rules with guest, passenger A, passenger B and collector identities. Verify that none can access the other wallet, pending holds, indexes or operation logs directly. Exercise the API with both signed-in UIDs. Retry reservations and dispute ownership using separate UIDs.
4. Verify a paid ticket at taxi-out still holds its amount. Verify capture from takeoff evidence, pre-takeoff refund, insufficient balance, seat replacement and recovery after lost responses. Check that the v1 API and offline shell keep old tickets and the balance never appears in public rows or caches.
5. The production procedure needs separate authorization. Establish a recoverable export, agree a read/write budget and validate the waiting-hold queue and largest cabin. Start with server flags disabled, verify the Worker build and migrate a test cohort before exposing broader access.
6. Stop new holds first during rollback. Leave settlement and the compatible Worker running. Reconcile all outstanding holds and use documented corrective ledger entries if a balance is wrong. Keep the existing journeys and ticket history in place.
