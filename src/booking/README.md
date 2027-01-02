# src/booking

Browser side of the simulator ticket reservation (no payment). The prices, seat ownership and eligibility are decided by the [booking service](../../booking-service/README.md); the browser only displays and submits.

| File               | Responsibility                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `main.js`          | Aircraft and taken seats for everybody, sign-in, name, reservation, ticket of the current flight, top passengers, labels in RU/EN/IT |
| `seat-map.js`      | Scheme of the whole aircraft: kinds, legend with prices, keyboard                                                                    |
| `ticket-motion.js` | The paper ticket drops in, gets a stamp and loses its stub                                                                           |
| `ticket-view.js`   | One ticket on the page: boarding pass, fare, download; shared with «Кабинет»                                                         |
| `boarding-pass.js` | Draws the pass as SVG (wide, phone, light) and makes the PDF file                                                                    |
| `recovery.js`      | Picks the signed-in passenger's own tickets and the ticket for the current flight                                                    |

The same block runs on the home page and on the booking page; both include `src/pages/booking-article.html`. Requirements: [RAD](../../docs/RAD.md) DA-FR-107 to 112, 121, 122, 124, 158 to 160. Tests: `tests/booking*.cjs`, `tests/seat-map.cjs`.

The cabin drawing and seat buttons are retained on SkyMiles price changes: only the legend, key and changed accessible prices are updated. The signed-in status discount is retained during a seat quote refresh, and replies from a previous seat, flight or account do not update the current form (#629). The reservation service remains authoritative.

Each aircraft drawing caches parsed simple chair templates and uses one SVG symbol per distinct detailed chair outline (more than three rects), with a local instance for each detailed chair. This avoids the measured paint overhead of using symbol instances for all seats. The button retains its own class, state, accessible description and text, and symbol IDs are unique across simultaneous maps (#631).

The booking key labels special row prices with a dash and green amount. The contextual flight switch uses the site secondary button, and the draft boarding pass uses the highest-priority concise seat characteristic without changing full cabin descriptions or pricing (#633).

Standalone concise seat characteristics on the draft ticket use sentence case in RU/EN/IT; full seat descriptions retain their original sentence-fragment casing (#640).

The draft uses the shared SkyMiles formula as a visible estimate until the server supplies a current quote. The combined discount (capped at 100%) is displayed next to any reduced whole-mile total and the crossed-out original; issued tickets show their stored effective discount. Rapid choices request only the final seat quote, and the same primary action retries a failed check without booking (#642).

At the stacked-ticket phone breakpoint, select and compare seats without scrolling the page or building the draft. The sticky cabin summary shows the selected seat, class and visible price; its single Continue action opens the existing draft and focuses the required field or action. Google sign-in retains the open draft, and the desktop ticket behavior is unchanged (#645).

Ordinary same-page schedule links reuse the loaded controller/configuration and retain the flight/journey URL and Back/Forward. Native links still work before startup or with modifier keys/new tabs. A generation-scoped availability request ignores old selections instead of serially waiting for them (#648).

`cabin-events.js` owns the verified scheduled-only availability subscription (#713): negotiate explicit canonical ID, validate both server-confirmed Firestore events and authoritative API revisions, coalesce changes, clear stale passenger and quote data, retry one stale cache response and fall back safely. Stable visible negotiated cabins have no 15-second availability traffic; hidden/offscreen/switched cabins release listeners. Near departure the standalone page adds one live-state guard while home keeps its existing adaptive source; active collector and unready deployments retain polling. The service remains the booking authority.
