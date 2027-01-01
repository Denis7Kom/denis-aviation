# SkyClub 2.0

Approved design for DA-FR-107–115, DA-FR-160 and DA-FR-192. The shared economy module defines the calculations for SkyClub 2.0. The existing virtual fare and hour tiers remain active until the versioned booking and account contracts are enabled.

See the [economy contract](SKYCLUB_ECONOMY.md) for SkyMiles, XP, levels and tariffs.

## Public presentation

The public club guide describes SkyClub 2.0, with its seven statuses and uncapped levels. A signed-in account follows the actual API contract: legacy responses show the original hour-based points and tiers. The aircraft catalogue describes geometry, capacity and seat attributes only; it has no flight-specific quote. The booking map retains legacy prices when redemption is off, and displays SkyMiles when a trusted planned duration is supplied. Regression: `tests/club-current-tier.cjs`, `tests/seat-map.cjs` and the isolated browser fixture (DA-FR-142, DA-FR-160 and DA-FR-299).

The booking preview labels the payable amount as the price, rounds the displayed base and payable amounts to whole SkyMiles (the exact server quote and reservation are unchanged), omits redundant price text on the reserve button, and shows an explicit warning only if available miles are insufficient. The cabin policy link remains beside ticket confirmation.

## Rollout

- The default Worker configuration has all SkyClub 2.0 features off. Enable `SKYCLUB_V2_ACCRUAL` to initialize eligible accounts and record new awards. Enable `SKYCLUB_V2_UI` for Wallet, progress and the opt-in ranking. Enable `SKYCLUB_V2_SETTLEMENT` before `SKYCLUB_V2_REDEMPTION` so held miles can be captured from flight evidence. The flags accept the string `true`.
- Deploy and test rules before the collector writes the optional immutable `airborneObservedAt` field. The collector and VATSIM tracker use observed airborne phases. Manual completion closes settlement without inventing a takeoff timestamp. Use the existing trusted Worker identity. Client access to wallets, pending holds and their cursors is denied.
- Earned history and old tickets stay in place. A UID wallet opens with the exact displayed legacy points and the per-journey historical XP. Opening is transactional and can race loyalty credits without counting a journey twice. Use a split dataset in the emulator before running any migration against staging.
- A newly issued ticket records the verified pricing basis. A stable hold ID survives aircraft replacement and the user may accept the new seat. Both the booking and the wallet share one transaction for each change. Large cabins are frozen while the minute task creates the new cabin generation in bounded transactions. The planner refuses release while a change is pending. The scheduled job commits each pricing change with its ticket.
- The public ranking preference is in the signed-in profile settings, separate from the wallet progress. The previous ranking projection and the wallet are separate. The all-time hours podium retains earlier public historical records without requiring another opt-in. It publishes only nickname, legacy tier and historical hours for those entries; explicit opt-out, owner hiding and account removal still exclude them. Only people who opt in to the new ranking appear with the new metrics. Candidate projection reads are cached for a minute, but visibility guards are fresh. The ranking sorts via single-field indexes; the all-time, UTC Monday-to-Sunday week and month filters are available for hours, completed flights and XP (the year API remains compatible). Prior opted-in projections without weekly totals use a cached, read-only derivation of the current week until their next refresh. The opt-in response includes lifetime public hours, completed flights, XP and level progress for the passenger card; neither balances nor holds nor account IDs are returned.
- Roll back new costs by disabling `SKYCLUB_V2_REDEMPTION` first. Continue running settlement until pending holds reach zero. The same Worker can serve the legacy interface if `SKYCLUB_V2_UI` is disabled. Keep wallet facts and reconcile with operations and tickets. Never restore an old Worker that cannot recognize outstanding paid tickets.

Ranking regression (DA-FR-115, DA-FR-142): `tests/skyclub-historical-ranking.cjs` covers the historical podium and withdrawal; `tests/skyclub-week-ranking.cjs` covers UTC week boundaries, historical projections, filtered ranking and public fields. The isolated `scripts/browser-smoke.mjs` fixture exercises desktop podium/mobile list, filter and card interactions, and compatibility with an older Worker.

See the [migration runbook](../firestore-migrations/skyclub-2.md) for staging verification and rollback checks.
