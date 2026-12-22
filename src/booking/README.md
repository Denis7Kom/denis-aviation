# src/booking

Browser side of the simulator ticket reservation (no payment). The prices, seat ownership and eligibility are decided by the [booking service](../../booking-service/README.md); the browser only displays and submits.

| File               | Responsibility                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `main.js`          | Sign-in, class and seat steps, passenger details, review, confirmation, ticket of the current flight, top passengers, labels in RU/EN/IT |
| `ticket-view.js`   | One ticket on the page: boarding pass, fare, download; shared with «Кабинет»                                                             |
| `boarding-pass.js` | Draws the pass as SVG (wide, phone, light) and makes the PDF file                                                                        |
| `recovery.js`      | Picks the signed-in passenger's own tickets and the ticket for the current flight                                                        |

The same block runs on the home page and on the booking page; both include `src/pages/booking-article.html`. Requirements: [RAD](../../docs/RAD.md) DA-FR-109 to 111, 121, 122, 124. Tests: `tests/booking*.cjs`.
