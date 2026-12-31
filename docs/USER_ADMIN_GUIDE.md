# User and administrator guide

Reference: DA-MAN · Version: 0.1.1 · Status: Draft

This guide describes repository-supported behavior in version 4.45.2. Current deployment and exact UI text require browser verification. Implemented passenger flows are described below; unreleased proposals and deployment acceptance remain separate.

## Visitors

Open the aviation website to browse the portfolio, pilot statistics, fleet models, destinations, flight tools, gallery and resources. Use the language control to choose Russian, English or Italian. The application includes a PWA manifest and service worker; installation and offline functionality depend on browser support and cached assets. Do not use the project as real-world navigation or travel guidance.

## Requesters

1. Open the request page and sign in with Google.
2. Select flight or ATC request type, network and the requested date, time and time zone. Provide the required callsign and route and optional contact details or notes.
3. Review the submitted request in the personal request view. Existing statuses include new, review, confirmed, declined, completed and cancelled.
4. Use the request conversation to contact the administrator where available. Eligible requests can be cancelled by their owner.
5. If notifications are supported on the device, use the offered permission and subscription controls. A browser permission alone does not establish that background delivery works.

Do not enter unnecessary personal information in free-text fields. If submission or notification fails, record the approximate time, device, language and visible error; do not share another user's data or credentials. Existing request and notification behavior is subject to TCS-REG-03 and TCS-NOT-03.

## Administrator

Sign in with the administrator's account and press **Админка** in the Cabinet menu; nobody else has this item. The page shows the aircraft of the current flight with the taken seats (press one to see the passenger), the gates, the hand-entered flight data, the ticket discount, a link to the requests, the correction of a flown ticket and the SkyClub passengers.

Use the request administration view to review requests, change allowed statuses, add comments and communicate with the requester. Do not use an ordinary account to test administrator functions with real data. Handle request content and contact details privately.

Telegram alerts about new requests work: the owner confirmed the delivery on 21 December 2026 (issue #66 is closed). If an alert does not come, follow the [release and operations guide](RELEASE.md) and the [Worker guide](../telegram-notifier/README.md); see #47–51 for browser-push reliability. A successful response from a provider is not by itself proof of a displayed browser notification. Confirm any test with dedicated authorized accounts and test requests.

### Flight planner

«Мои рейсы» in «Админка» holds the coming flights. «Добавить рейс» opens the form: date, time in UTC, two ICAO codes, aircraft, status, and a callsign and a note that only the administrator sees. A draft and a scheduled flight are private; a published one appears in «Расписание» on «Полёты» and, within 24 hours of departure, on the home page when no VATSIM plan is filed.

The planner recognises the flight by its route and by the departure within 3 hours of the plan, then marks it «В полёте» and, after the arrival, «Завершён». A flight that has not departed 3 hours after the planned time becomes «Отменён». «Отменить рейс» does it at once; a published flight then stays in «Расписание» marked «Отменён» until its planned departure. Cancelling, completing and deleting need a second press.

The existing «Завершить» confirmation is available for a non-terminal flight, even while VATSIM sees it. The hours use the recorded start or the scheduled departure if unavailable, and the entered UTC arrival or server time if left empty. A time before departure or over 24 hours after departure is refused. An explicitly entered future UTC arrival is allowed; completion starts crediting passengers immediately using that time. If crediting fails, the queue retries without duplicating hours; deletion waits until eligible credits are resolved. Cancelled or intentionally reversed credits are not reissued. Cancellation is unchanged.

«Гейты» follows the current active or valid filed flight, otherwise the nearest future scheduled/published flight. Planned gate edits are saved against that flight with an audit record, without replacing the live flight. The actual arrival gate still needs the existing arrival evidence.

## Passenger workflow (4.45.2)

1. Open Flights, view the published timetable and choose an eligible flight; the reservation block shows the available cabin.
2. Select a free seat. Read seat facts, route and the fictional fare. Sign in with Google if needed, choose your own SkyClub name on the first successful booking, or use the saved name on subsequent bookings; enter optional contact email, then issue the ticket. Change the name only in Cabinet → Settings; old issued tickets and accrued hours stay unchanged. No real payment is made.
3. Open the confirmed boarding pass; if the request times out, retry the same operation rather than creating another. The server rejects a duplicate account/flight reservation.
4. Open Cabinet to retrieve the ticket, journeys and SkyClub statistics. Completion credits eligible journeys on the trusted service. Notification delivery depends on user preferences and provider availability.
5. For a transfer itinerary, follow the next-flight action; only open flights can be reserved. Staff and administrator workflows remain authorized separately.

Current menu: Flights, Hangar, Home, Routes, Simulation, search, language, Cabinet. The administrator uses the protected Admin page for the planner, manifest, gates, checklist, briefings, fleet, log, economy, vote, staff and passenger ranking controls. Access scope depends on the configured role; do not test privileged changes with a real passenger identity. For current deployment limits, see [CURRENT_BASELINE.md](CURRENT_BASELINE.md).

## Support and maintenance

For defects, record reproduction steps, expected and actual behavior, environment and sanitized evidence. Search existing GitHub issues before opening a new one. Use the [repository workflow](../AGENTS.md). Operators follow [release and operations guide](RELEASE.md), not instructions copied from old deployment screenshots. For data access or deletion requests, refer to the owner; the final retention and deletion policy remains unresolved.
