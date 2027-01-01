# Reduce redundant notification reads while preserving event recovery

DA-FR-363, TCS-NOT-20. The notification scan preserves the message cursor, owner routing and delivery queue. A complete first page can supply the recent set. Larger collections still use both queries. tests/browser-push.cjs exercises query budgets and delivery.

Verify with `npm run check`. The assertions count simulated provider calls. Measure the deployed effect over a full quota day. Roll back by redeploying the previous build. No data migration is required.
