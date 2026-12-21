# Denis Aviation 4.0 — release notes

The version number is set by the automatic release workflow from the merged commit titles.
This release is marked major (`feat!`) because the site structure and the navigation changed.

## What is new

- **Navigation.** Four groups (Flights, SkyClub, About the pilot) plus a personal «Кабинет» menu
  with language, animation and requests. Page addresses did not change.
- **Home page.** Hero and the PASSION. PROCEDURE. PRECISION. strip, statistics, the «Лечу прямо
  сейчас» block (status above the line, speed and altitude below it, gate and times under the
  airports), a prominent ticket block, the top three, then the rest.
- **Simulation.** The game is the «Симуляция» section of Flights; the home page has a mini radar
  with a «Play» link.
- **Administrator panel (`admin/`, owner only).** Manifest of the current flight (read only), club
  list with search and hiding from the public top three, manual flight data (expected arrival,
  status, note, next flight) shown to visitors as «entered manually». Requests and gate entry stay
  on the requests page.
- **Notifications.** The Telegram alert shows the request details.
- **Documentation.** RAD 0.2.17 with scenarios SC-16 to SC-21, use cases UC-23 to UC-27 and
  requirements FR-127 to FR-132; security self-review in `SECURITY_REVIEW_4_0.md`.

## For the owner after deployment

1. Hard-reload the site (Ctrl+F5) and open `/admin/` signed in as the owner.
2. Check the manifest, hiding a passenger and saving manual flight data.
3. Confirm private vulnerability reporting is enabled in the repository Security settings.

## Not part of this release

Passenger notification preferences and gate-change delivery (#69) and verification of browser push
on real devices (#47–#51).
