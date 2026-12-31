# SkyClub 2.0 economy contract

Approved calculations for DA-FR-107–115 and DA-FR-160. Existing bookings keep their previous terms until the SkyClub 2.0 contracts are enabled.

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

A reservation uses fractional planned hours from trusted, whole planned minutes. An ordinary window, aisle or middle seat in Economy is free. The first and quiet rows qualify for Preferred. Comfort uses Premium Economy. Use the maximum of the cabin rate and any applicable seat rates. Apply the fixed status discount to that maximum and round once, with halves rounded up.

| Tariff          | SkyMiles before discount |
| --------------- | ------------------------ |
| Economy         | 0                        |
| Preferred       | 20 + 10 × T              |
| Extra Legroom   | 40 + 20 × T              |
| Exit Row        | 60 + 20 × T              |
| Premium Economy | 150 + 50 × T             |
| Business        | 250 + 50 × T             |
| First           | 500 + 100 × T            |

Verify with `tests/skyclub-economy.cjs` and the repository check. When integrating the contract, keep the server authoritative for all quotes, rewards, balances and booking changes.
