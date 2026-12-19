# Fleet catalog and cabin configuration

Reference: DA-FLEET · Version: 0.1.0 · Status: Review draft

## Current renderer catalog

Source: [src/data/aircraft.js](../src/data/aircraft.js) at baseline 3.11.1 / 60456ea5. The values below are stored renderer parameters, not independently verified certified aircraft specifications.

| Persistent index | Code | Aircraft         | Length parameter | Span parameter |
| ---------------- | ---- | ---------------- | ---------------- | -------------- |
| 0                | B77W | Boeing 777-300ER | 73.9             | 64.8           |
| 1                | A339 | Airbus A330-900  | 63.7             | 64             |
| 2                | A333 | Airbus A330-300  | 63.7             | 60.3           |
| 3                | A35K | Airbus A350-1000 | 73.8             | 64.75          |
| 4                | B737 | Boeing 737-700   | 33.63            | 35.8           |
| 5                | A321 | Airbus A321-200  | 44.51            | 34.1           |

Existing indices are persistent flight-log references: append new renderer models instead of reordering them. Preserve the existing geometry and renderer invariants in [architecture](architecture.md).

## Future cabin configuration

The owner-approved specification lists aircraft families for future booking. That scope is not identical to the existing renderer inventory: A320 and B787 are proposed future cabin families, not current renderer entries. Separate type/variant, configuration version and supported classes. Approval of a family does not establish a real airline layout, seat count or exact premium.

For each future configuration document: aircraft identity and provenance; approved layout/version; cabin classes; unique seat IDs; row/position and comfort attributes; exit rows; WC and wing visual placement; accessible alternative list; validation and licensing; fixture/case references. Only approved available seats may be booked. See [RAD](RAD.md), DA-FR-107–110, [data model](DATA_MODEL.md), and TCS-BOOK-01–04. Exact configuration remains an implementation-stage decision in #68.
