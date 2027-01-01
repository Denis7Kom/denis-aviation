# SkyClub 2.0 economy contract

Approved calculations for DA-FR-107–115, DA-FR-160 and the additive SkyMiles discount refinement of DA-FR-166. Existing bookings keep their previous terms until the SkyClub 2.0 contracts are enabled.

For an eligible completed flight, T is the credited duration in fractional hours. One flight yields 100 × T SkyMiles and 100 + 50 × T XP. Round each award once to the nearest integer, with halves rounded up. Purchases spend only SkyMiles. A premium ticket earns the full award. Both units remain valid indefinitely. The lifetime level is 1 + floor(XP / 300). The following table sets the status and the SkyMiles discount.

| Levels    | Status   | Discount |
| --------- | -------- | -------- |
| 1–3       | Explorer | 0%       |
| 4–6       | Bronze   | 5%       |
| 7–10      | Silver   | 10%      |
| 11–15     | Gold     | 15%      |
| 16–21     | Platinum | 20%      |
| 22–29     | Diamond  | 25%      |
| 30 onward | Legend   | 30%      |

A reservation uses fractional planned hours from trusted, whole planned minutes. An ordinary window, aisle or middle seat in Economy is free. The first and quiet rows qualify for Preferred. Comfort uses Premium Economy. Use the maximum of the cabin rate and any applicable seat rates. Apply the status discount plus the owner-defined SkyMiles discount, capped at 100%, to that maximum and round once, with halves rounded up. The owner setting defaults to 0%; the legacy virtual EUR discount remains independent. Quotes and new reservations use trusted current settings, and issued tickets retain both discount components for seat changes and aircraft replacement. A stale quote is rejected if its discount or price changes.

| Tariff          | SkyMiles before discount |
| --------------- | ------------------------ |
| Economy         | 0                        |
| Preferred       | 20 + 10 × T              |
| Extra Legroom   | 40 + 20 × T              |
| Exit Row        | 60 + 20 × T              |
| Premium Economy | 150 + 50 × T             |
| Business        | 250 + 50 × T             |
| First           | 500 + 100 × T            |

Verify with `tests/skyclub-economy.cjs`, `tests/skyclub-admin-discount.cjs`, `tests/skyclub-booking.cjs` and the repository check. When integrating the contract, keep the server authoritative for all quotes, rewards, balances and booking changes.

The draft shows the locally estimated whole-mile price immediately, with a clear pending or guest label. When the displayed total is reduced, it shows the crossed-out original and capped combined discount. Only a current authoritative quote allows a new SkyMiles reservation; a failed check can be retried without a reservation. The issued ticket displays its stored effective discount.
