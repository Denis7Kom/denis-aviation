# Reuse account reconciliation reads without weakening ticket checks

DA-FR-370. The cabinet asks for the account in the reconciliation response. Older Workers still return credits alone, so the client falls back to GET. The ticket and journey lists live for one request and are discarded on changes. Credit eligibility is checked again inside the transaction. tests/loyalty.cjs verifies one list per collection for an unchanged account and parity with GET.

Verify with `npm run check`. The assertions count simulated provider calls. Measure the deployed effect over a full quota day. Roll back by redeploying the previous build. No data migration is required.
