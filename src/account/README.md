# src/account

Passenger account page: private tickets, completed journeys, SkyClub progress and removal of account data. Tickets and journeys come from the [booking service](../../booking-service/README.md) for the signed-in user; `requests.js` lists the user's own flight requests from Firestore with their status and unread replies; `channels.js` holds the notification switches; `loading.js` draws the wait for the data. Entry point `main.js`, bundled as `account-page.js`. Related: [passenger account design](../../docs/PASSENGER_ACCOUNT.md). Tests: `tests/cabinet.cjs`, `tests/loyalty.cjs`.
