# Security, privacy and risk register

Reference: DA-RISK · Version: 0.1.1 · Status: Draft  
This is a qualitative design assessment, not a penetration test, legal opinion or verification of production configuration. Owner and resolution dates are unassigned until agreed.

## Assets and trust boundaries

Assets include request content and contact details, account identifiers, passenger bookings and future manifests, notification subscriptions, administrator controls, service credentials and the integrity of flight and loyalty records. Visitors and authenticated users operate through an untrusted browser. Firestore rules, trusted server logic, service-account IAM and administrator authorization are separate boundaries. Third-party feeds and notification providers are external inputs, not authoritative proof of passenger eligibility or flight completion.

## Risk register

| ID   | Risk or failure mode                                                                       | Consequence                                          | Planned control or decision                                                                                                              | Status                                  |
| ---- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| R-01 | Client manipulates owner, price, phase or seat availability                                | Unauthorized booking or inconsistent fare            | Trusted authorization and server-side validation in one appropriate atomic booking operation; concurrency tests                          | Proposed                                |
| R-02 | Concurrent requests or retries reserve same seat or multiple seats for same account/flight | Conflicting tickets and passenger confusion          | Unique active flight/seat and account/flight reservations, idempotency key and retry tests                                               | Proposed                                |
| R-03 | User reads another passenger's booking or manifest                                         | Disclosure of personal data                          | Deny by default; scope reads to owner or authorized admin; negative rules/service tests                                                  | Proposed for passenger domain           |
| R-04 | Secrets or device tokens leak via source, logs or issue                                    | Unauthorized access and data exposure                | Approved secret storage, least privilege, sanitized evidence, rotation procedure                                                         | Existing practice requires verification |
| R-05 | Feed stale, incomplete or incorrect; reconnect interpreted as arrival                      | Misleading live view or false loyalty credit         | Freshness/source labels, stable identity, completion evidence or authorized review, reversible ledger                                    | Proposed                                |
| R-06 | Estimated/planned stand shown as actual                                                    | Passenger receives misleading gate information       | Separate source, confidence and state; authorized actual confirmation; phase visibility tests                                            | Proposed                                |
| R-07 | Third-party outage, unsupported fields, changed terms or quota exhaustion                  | Missing or delayed features                          | Verify provider terms, cache/fallback behavior, quotas and costs before selection; show unavailable/stale states                         | Open                                    |
| R-08 | Telegram or push notification missed or duplicated                                         | User misses an update or sees a duplicate            | Telegram works (#66 closed 2026-12-21); check push in #47–51; record provider vs device outcome, consent, retry and deduplication limits | Telegram closed; push open              |
| R-09 | Public ranking or logs reveal passenger identity/contact                                   | Privacy harm                                         | Explicit public-profile policy, minimal fields, consent and withdrawal; retention decision                                               | Open                                    |
| R-10 | Release breaks routes, request features or offline cache                                   | Loss of access or stale application                  | Phase-zero regression, base-path/anchor tests, service-worker update tests, independent rollback plans                                   | Proposed                                |
| R-11 | Persistent data or Worker cursor reset during troubleshooting                              | Lost or repeated notifications or unrecoverable data | Preserve state, document backup/restore and require an approved change plan                                                              | Open                                    |
| R-12 | Unexpected paid service or exhausted free quota                                            | Cost or disruption                                   | Verify current quotas and costs before adoption; owner approval for billing changes                                                      | Open                                    |

Risk ratings and priority are not assigned without agreed likelihood/impact criteria and evidence. Assign accountable owners, decisions and review dates in a later revision.

## Security requirements for future design

- Apply least privilege across browser, database rules, service accounts and administrator operations. UI visibility is not authorization.
- Validate and limit input at trusted boundaries. Apply appropriate abuse controls before exposing booking and notification endpoints.
- Protect secrets and minimize collected passenger data; name or nickname only, optional private email, class and seat. Define retention, deletion, backup, access-request handling and breach response before production collection.
- Make security-sensitive state transitions and gate overrides auditable without logging credentials or unnecessary personal content.
- Test authorization, race conditions, idempotency, privacy choices and failure recovery with isolated identities. Track evidence in [test strategy](TEST_STRATEGY.md).
- Verify external data licenses and current provider terms. Do not equate transport/provider acceptance with successful end-user delivery.

See [data model](DATA_MODEL.md), [interface control document](ICD.md) and [release and operations guide](RELEASE.md). Production changes and deployments require separate authorization.
