# Product design and interface specification

> **4.45.2 — current reference.** Current navigation and actual page responsibilities are in [CURRENT_BASELINE.md](CURRENT_BASELINE.md#user-facing-implementation). The historical mockups and earlier navigation below are design records, not the released menu.

Reference: DA-DPD · Version: 0.1.0 · Status: Draft

Design scope describes the planned experience. It does not assert that these screens exist. [RAD](RAD.md) defines requirements; [SDD](SDD.md) defines architectural boundaries; [test strategy](TEST_STRATEGY.md) describes acceptance scenarios. Decisions on final route names, exact family seat layouts and visual assets remain open.

## Navigation and page responsibilities

The [multipage route map](MULTIPAGE_NAVIGATION.md) documents the portfolio and request entry points after the phase-zero split. The table below describes the planned passenger experience.

| Area                      | Purpose                        | Principal content                                                 |
| ------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| Home                      | Compact overview               | Existing identity and statistics, live summary and shortcuts      |
| Flights                   | Live and scheduled journeys    | Live status, flight details, booking, flight history              |
| Fleet                     | Explore aircraft               | Existing models and configuration-specific cabins                 |
| Destinations              | Explore network                | Hubs, destinations and airport map                                |
| SkyClub                   | Passenger progression          | Tiers, own statistics and consent-aware top three                 |
| About, Resources, Contact | Existing informational content | Biography, aviation resources and contact                         |
| Account                   | Private passenger space        | Profile, bookings, tickets, journeys and notification preferences |
| Admin                     | Restricted operations          | Manifests, automatic booking status and gate management           |

Group navigation under Home, Flights, Explore, SkyClub, About and account menu. Use physical page directories on GitHub Pages with shared design and a responsive menu. Preserve access to existing request features and existing links; define route mapping before implementation. Admin access is enforced by trusted authorization.

## Conceptual screen mockups

The flowcharts describe content hierarchy. Original rendered HTML mockups and desktop/mobile captures are linked in the [RAD UI model](RAD.md#45-user-interface-model-and-navigation) and [visual index](mockups/README.md). These are review concepts, not final assets or implementation evidence.

### Flights: active flight

```mermaid
flowchart TD
    A["Flights · live status and freshness"]
    B["Route · origin → destination"]
    C["Aircraft · callsign · available telemetry"]
    D["Radio strip · available COM frequencies"]
    E["Phase-dependent gate and airport weather"]
    F["Booking availability and action"]
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
```

Live data must distinguish offline, stale and unavailable. Radio is compact; frequency is not proof of speech. Gate and weather visibility follow the latest owner refinements in [future scope](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md). If booking is unavailable, state the reason where known.

### Passenger booking

```mermaid
flowchart TD
    A["Choose cabin class"]
    B["Choose available seat"]
    C["Passenger details"]
    D["Review fare and full discount"]
    E["Confirmed ticket"]
    A --> B --> C --> D --> E
```

The current step, progress, back action and accessible errors remain visible. Show only classes in the aircraft configuration. Seat selection presents standard, window, aisle, exit-row and extra-legroom attributes and an available/selected/occupied key. Wings have no text label; lavatories are marked WC. Apply only the highest applicable seat premium, no stacking; distance-based fare and numerical factors are approved in RAD. Total is zero; no payment is requested.

Draw inspiration from TaxiLux motion and adapt to this site's design. Apply panel reveals, seat highlights and ticket assembly only when usable and performant. The confirmation animation starts after server success. Respect reduced motion, preserve focus and retain input on recoverable failure.

### Account and loyalty

| Component             | Display and constraints                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Profile               | Nickname with current tier immediately below; personal information visible only to authorized account      |
| Journeys              | Booked, completed and cancelled states, plus ticket access                                                 |
| Statistics            | Completed flights, verified hours, distance, visited airports, countries, longest flight and tier progress |
| Airport map           | Pins for eligible airports visited together on completed booked flights; route lines not required          |
| Notifications         | Category/channel choices and unsubscribe controls                                                          |
| Public top passengers | Up to three consenting profiles, nickname, tier and verified hours only                                    |

Private eligibility and airport counting for Issue #71 follow the verified full-flight and distinct-airport rules in RAD. Public consent behavior and leaderboard tie-breakers belong to Issue #73. Avoid presenting unverified estimates as verified loyalty credit.

## Interaction states

Each relevant component needs loading, available, empty, stale, unavailable, error and retry states. Separate an actual gate from a planned gate. Use text as well as color for status. Keep destructive or sensitive actions explicit and protect against duplicate submissions. Define focus placement on step changes and errors.

Support RU/EN/IT, keyboard operation, small screens and reduced motion. Provide alt text for meaningful images and accessible labels for interactive seat cells. Decorative animation does not communicate essential status by itself.

## Visual and content constraints

Reuse or adapt Denis Aviation colors and typography; final tokens and measurements require design review. Use original or appropriately licensed aircraft imagery; do not infer registration from aircraft type. Use natural aviation terms and a concise site footer simulation disclaimer; standalone tickets need a discreet notice that they are not valid for real travel. Do not imply airline or VATSIM endorsement.

## Static visual concept

See [passenger experience mockup](mockups/passenger-experience.html) for a responsive, nonfunctional illustration using the existing site colors. All values and cabin excerpts are fictional examples. The mockup is not a production route or approved cabin map.

For the class, details, conflict, confirmed ticket, live variants, admin and preference screens, see [workflow states](mockups/workflow-states.html). The [design system](DESIGN_SYSTEM.md) defines observed tokens and proposed component states; [accessibility specification](ACCESSIBILITY_SPEC.md) defines acceptance criteria.

### Accepted cabin and booking refinements (2026-12-20)

Twelve family templates (CABIN_LAYOUTS_DESIGN) are automatically selected from aircraft type, independent of the callsign; use original/authorized unbranded visuals. The shared template implementation is not promoted in the UI. Show numbered seats, boundaries, color with text for supported classes, aisles, toilets, kitchens, doors and wings; defer kitchens, bars and lounges. Keep booking available through pushback when eligible; do not expose manual open/close control. One booking per account/flight. Details require full name or nickname and class/seat; optional private email. Account offers ticket viewing only, not seat/class changes or cancellation in the first release. Aircraft substitution handling remains open. Static mockups use illustrative sample configurations and fares.
