# Reduce cabin privacy lookups for anonymous seat maps

DA-FR-288. Public availability keeps the three-second cache and the client keeps its 15-second polling interval. The private exclusion list is required only when a seat can expose an identity. tests/booking-availability-performance.cjs covers the empty cabin, occupied seats and hidden identities. A Firestore field mask returns only uid and name for public availability. It reduces transfer size, not the number of billed seat documents.

Verify with `npm run check`. The assertions count simulated provider calls. Measure the deployed effect over a full quota day. Roll back by redeploying the previous build. No data migration is required.
