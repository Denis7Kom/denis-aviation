# Passenger account and SkyClub — Issue #71

The account page uses Firebase Google sign-in and the existing private booking Worker. The static site stores no private account response in the service worker cache. The API authenticates every request with a Firebase ID token; Firestore rules deny browser clients direct access to reservation records.

## Credit and review

The collector records the first observed pushback or movement from the departure stand as `blockOffAt`, then the verified parked arrival as `blockOnAt`. The difference includes pushback, taxi-out, airborne time and taxi-in. A discontinuity, a collector restart during the flight, uncertain flight, missing start, missing parked arrival or incompatible flight identity prevents automatic credit. Previous flight records are not backfilled. A booking confirmed during pushback remains eligible for the full recorded block time.

The account page calls `POST /account/reconcile` on open. For a completed booked flight with reliable evidence, it atomically creates one journey and one ledger credit. Repeating reconciliation does not create another credit. `GET /account` reads only the authenticated passenger's tickets and journeys and does not mutate them. Pending tickets remain visible without verified hours. Tier selection uses unrounded milliseconds at 0, 1, 4, 10, 20, 40 and 80 hours. Reversed journeys do not contribute to any statistic or map pin.

The owner may reverse an invalid credit or correct the block times using the correction form on the admin page. The Worker verifies the owner email, verified email state and Google sign-in provider through the accepted Firebase token. Every review writes a new ledger revision with a required reason. Previous ledger entries remain available for audit until the passenger deletes the account data. A correction requires a completed flight record and a time interval within its observed session. The account page never trusts a client-submitted aggregate. The review form requires the timing fields only while the correction action is selected, and it recomputes that state after every reset (Issue #87, TCS-LOYAL-04).

The private map uses distinct departure and **actual** arrival airport codes from credited booked journeys. It uses the existing Natural Earth land geometry and pinned OurAirports coordinates. The country map was generated from the [OurAirports airports CSV](https://davidmegginson.github.io/ourairports-data/airports.csv) downloaded on 2026-12-20, SHA-256 `07d1a9e45e4fc9c27e86aff807b5f24df23024286cd45e77d991995e2d46f45f`. It maps 9,706 of the 10,350 ICAO coordinates in the fare snapshot. An airport without a country code remains a visible pin but is excluded from the country count. Distance uses the actual arrival coordinates where available; an unknown destination contributes no estimated distance.

## Endpoints and privacy

| Endpoint                  | Access                           | Result                                                                                                                         |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `GET /account`            | Authenticated passenger          | Own profile, tickets, journeys and derived statistics                                                                          |
| `POST /account/reconcile` | Authenticated passenger          | Idempotently credit own verified completed booked journeys                                                                     |
| `POST /account/profile`   | Authenticated passenger          | Save a 1–60-character nickname                                                                                                 |
| `POST /admin/review`      | Verified Google sign-in by owner | Reverse or correct one reference with an audit reason                                                                          |
| `POST /data-removal`      | Authenticated passenger          | Delete tickets, contacts, reference indexes, profile, journeys, ledger and account locks; anonymous occupied seat locks remain |

Signing in means accepting the account and privacy policy, which includes showing the nickname, tier and verified hours of the top three passengers on the home page and «Билеты» (Issue #73, ADR-10). There is no per-profile switch. A passenger without a nickname is not listed, and removing the data removes the entry. The service logs no passenger names, emails or review reasons. Optional reservation email still expires after 30 days. The account page shows only the current authenticated UID's data and clears it on account change. No real payment or travel entitlement exists.

The booking page reuses `GET /account` to list the passenger's own tickets, so a ticket can be recovered after a lost confirmation or a reload without its reference and without a new reservation (Issue #86, DA-UC-19). The manual reference lookup remains.

## Verification and release

Run `npm ci`, `npm run check` and `npm run test:firestore-rules` in an environment with Bash and the pinned Firestore emulator JAR. The domain fixture covers tier boundaries, one credit, two-account isolation, reversal, correction and uncertain timing. The Firestore integration fixture covers the same credit transaction, repeat request and deletion. Browser acceptance must cover RU/EN/IT, keyboard navigation, 320 CSS px, account switch and offline shell with no private data. A real complete MSFS 2020/GSX flight and a dedicated passenger test account are still required before claiming live end-to-end verification or enabling the booking API on the public site.

## Ranking maintenance (#530)

Nickname updates, credits and owner reviews mark the private account for refresh in their own transaction. Public ranking is computed from a consistent profile and journey snapshot. The Worker tries immediately; if unavailable, the minute task checks an indexed batch of pending accounts every five minutes. It handles up to three each time and rotates failed attempts behind other pending accounts. Existing cache freshness may lag by up to one minute. Earned or reversed hours are never changed by a ranking refresh.

## Stable SkyClub name (#531)

An account represents one passenger. The first successful purchase establishes the profile name if none has been chosen; later tickets use that name. Change it in Cabinet → Settings. The ranking and future tickets use the new name, while issued tickets retain their original passenger snapshot and existing points remain unchanged.

### Airport presentation names (#618)

The shared airport-place-labels.js catalogue is generated from [OurAirports public-domain data](https://ourairports.com/data/) at the [same pinned commit](https://github.com/davidmegginson/ourairports-data/tree/f197478cd89b8b81005f61ebaf4dd42b5d9a8a49) as the existing coordinate reference. The generator verifies SHA-256 and exact ICAO/coordinate matches for all 10,350 entries. It stores the published municipality (airport name when missing) and optional valid IATA code. Existing curated RU/EN/IT city labels take precedence; other names are source spellings, not invented translations. LEAL is Alicante, confirmed by [ENAIRE AIP](https://aip.enaire.es/aip/contenido_AIP/AD/AD2/LEAL/LE_AD_2_LEAL_en.html). Load one shared content-revised script before page bundles; it is cached offline once. No external runtime lookup, no changes to route/coordinate/pricing logic, and no aviation navigation guarantee. To regenerate, download the pinned airports.csv and run `python3 scripts/generate-airport-directory.py airports.csv`, then repeat with `--check` and build.

### Recent SkyMiles history (#726)

The profile shows its existing flight history on the left and, when the account response exposes it, up to five available-balance movements on the right. Reason on the left, signed whole SM on the right (green credit, red debit); narrow layouts stack. A profile with wallet movements but no flights can show the history alone. Old API responses hide the block; unavailable and partial history are clearly marked. Daily reward claim updates this small block and balance directly, without replay or extra account read. See [SkyClub 2.0](SKYCLUB_2.md) for private data and rollout guarantees.
