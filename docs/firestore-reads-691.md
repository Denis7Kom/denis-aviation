# Preserve safe minute worker reads across read-only transactions

DA-FR-333, TCS-TRACK-02. The minute task can reuse its initial batch after a successful read-only transaction. Writes, failures and retries invalidate the batch. tests/minute-read-budget.cjs checks one provider batch across a no-op, fresh data after writes and recovery after failure.

Verify with `npm run check`. The assertions count simulated provider calls. Measure the deployed effect over a full quota day. Roll back by redeploying the previous build. No data migration is required.
