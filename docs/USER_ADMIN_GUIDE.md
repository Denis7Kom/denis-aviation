# User and administrator guide

Reference: DA-MAN · Version: 0.1.1 · Status: Draft

This guide describes repository-supported behavior in version 3.11.1. Current deployment and exact UI text require browser verification. The future passenger system is not available merely because it appears in the specification.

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

## Planned passenger workflow

After a separately approved implementation, passengers are expected to browse current or scheduled flights, select available class and seat from the automatic family configuration, review a fictional fare with full discount, obtain a ticket, and view their own journeys and loyalty data. Booking eligibility will be automatic through pushback subject to eligibility; no manual early closure. Only one seat per account per flight. Passenger identity is full name or nickname, with optional private email; confirmed ticket viewing is supported, self-service amendments/cancellation deferred. Administrators will view manifests and manage gate assignments. Future workflows are described in [product design](DPD.md); no passenger service or real payment is implied.

## Support and maintenance

For defects, record reproduction steps, expected and actual behavior, environment and sanitized evidence. Search existing GitHub issues before opening a new one. Use the [repository workflow](../AGENTS.md). Operators follow [release and operations guide](RELEASE.md), not instructions copied from old deployment screenshots. For data access or deletion requests, refer to the owner; the final retention and deletion policy remains unresolved.
