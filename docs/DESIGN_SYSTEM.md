# Design system and screen states

Reference: DA-DS · Version: 0.1.0 · Status: Review draft

Reuse the existing dark aviation palette from [style.css](../style.css), typography and restrained motion. The following tokens are observed in existing CSS; component dimensions, responsive behavior and expanded patterns are proposed for review.

| Token | Existing value | Role                                                                   |
| ----- | -------------- | ---------------------------------------------------------------------- |
| bg    | #05080e        | Page background                                                        |
| panel | #0b111c        | Cards and surfaces                                                     |
| ink   | #eef4ff        | Primary text                                                           |
| muted | #9bacc4        | Secondary text                                                         |
| blue  | #73baff        | Accent and contextual data                                             |
| lime  | #c2ff8a        | Emphasis and active state                                              |
| line  | #a3c7fa26      | Decorative separation; not sufficient alone for all control boundaries |
| sans  | Manrope, Arial | Reading and interface                                                  |
| mono  | IBM Plex Mono  | Compact telemetry and technical labels                                 |

Use visible text, symbols and borders for occupied/selected/available states. Check actual foreground/background contrast for each component and state. Use semantic native controls where possible. Prefer 44 CSS px for primary touch actions, consistent spacing, and visible focus. See [accessibility specification](ACCESSIBILITY_SPEC.md).

## Component states

| Component    | Normal                          | Alternate states and required feedback                                                         |
| ------------ | ------------------------------- | ---------------------------------------------------------------------------------------------- |
| Live panel   | Known flight with source/time   | Offline, stale, unavailable, incomplete, diversion; hide unknown telemetry                     |
| Gate         | Known planned or actual stand   | Unknown hidden; manual source and status; phase rules in RAD                                   |
| Weather      | Appropriate airport observation | Stale/unavailable/hidden by phase; use text and icon with temperature/precipitation            |
| Cabin/seat   | Class and available seat        | Unsupported class hidden; occupied unavailable, selected, premium attribute, conflict recovery |
| Booking      | Step progress and selection     | Loading, closed, conflict, failed, retry, confirmed; preserve valid values                     |
| Ticket       | Confirmed reservation           | Loading/history/cancelled, access denied, download optional only if approved                   |
| Account      | Private journeys and tier       | Empty, loading, cancelled, progress, preferences, error                                        |
| Leaderboard  | Consenting top three            | Empty/hidden profile, no private fields, approved tie policy                                   |
| Admin        | Manifest and gate controls      | Unauthorized, empty, stale, conflict, confirmed update and audit                               |
| Notification | Explicit opt-in state           | Permission denied, provider unavailable, unsubscribed, error and retry                         |

Booking motion can use the owner's TaxiLux reference for class/seat transition and ticket reveal, with a static confirmation equivalent and reduced-motion behavior. No effect substitutes for a server-confirmed result.

## Information architecture and route proposal

| Proposed relative path | Page                                       | Migration concern                                       |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------- |
| /                      | Home                                       | Preserve current landing identity and link destinations |
| /flights/              | Live, upcoming, history and booking entry  | Deep links and state                                    |
| /fleet/                | 3D aircraft and cabin configurations       | Lazy load renderer and stable aircraft indices          |
| /destinations/         | Airport network and map                    | Accessible list alternative                             |
| /skyclub/              | Public leaderboard and loyalty explanation | Privacy and empty states                                |
| /about/                | Owner biography                            | Existing anchors                                        |
| /resources/            | Aviation resources                         | Existing labels and external links                      |
| /contact/              | Contact and request entry                  | Preserve requests.html                                  |
| /account/              | Signed-in profile, bookings, settings      | Authentication and deep-link recovery                   |
| /admin/                | Authorized operations                      | Trusted access control                                  |
| /requests.html         | Existing request and chat                  | Keep compatibility; migration only after regression     |

Paths are logical relative to the GitHub Pages project base, not root-domain absolute links. The actual inventory and redirect/anchor mapping are implementation deliverables in #67.

Visual reference: [passenger experience](mockups/passenger-experience.html) and [booking and admin states](mockups/workflow-states.html). Fictional data shown in these documentation-only concepts is not live or a product promise.

The [multipage overview](mockups/site-structure.html) illustrates the existing content migration and navigation grouping. Heavy imagery and actual existing interactive components are intentionally represented by placeholders, not proposed replacements.
