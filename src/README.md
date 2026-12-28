# src

Source of the browser code and of every page. The root `*.js` bundles and `*.html` pages are generated from here by `npm run build`; edit `src/`, never the generated files.

| Path                                            | Responsibility                                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [main.js](main.js)                              | Shared site behavior (flights, fleet, map, language, requests UI); bundled as `app.js`             |
| [pages/](pages/README.md)                       | Page templates, shared header, footer and route table                                              |
| [live-flight/](live-flight/README.md)           | VATSIM live flight card, weather, phase, arrival times; bundled as `live-flight.js`                |
| events/                                         | Calendar of VATSIM events on «Полёты»; bundled as `events-page.js`                                 |
| schedule/                                       | «Расписание», the published flights of the owner on «Полёты»; bundled as `schedule-page.js`        |
| vote/                                           | «Куда летим дальше?», the vote for a destination on «Полёты»; bundled as `vote-page.js`            |
| fleet/                                          | «Авиапарк», the individual aircraft of the fleet on «Полёты»; bundled as `fleet-page.js`           |
| flight-log/                                     | «Записано сайтом», the statistics of recorded flights on «Полёты»; bundled as `flight-log-page.js` |
| replay/                                         | «Повтор рейса», the recorded track of a flight for «Кабинет» and «Админка»                         |
| palette/                                        | «Поиск по сайту» (Ctrl+K), read at its first opening; bundled as `palette.js`                      |
| motion/                                         | Movement shared by the blocks, in TypeScript                                                       |
| types/                                          | What `page-shell.js` gives to TypeScript modules                                                   |
| [booking/](booking/README.md)                   | Reservation flow in the browser; bundled as `booking-page.js`                                      |
| [account/](account/README.md)                   | Passenger account page; bundled as `account-page.js`                                               |
| [flight-lifecycle/](flight-lifecycle/README.md) | Flight phase rules and public flight store                                                         |
| [data/](data/README.md)                         | Static data: aircraft, airports, flights, cabin layouts                                            |
| [aircraft/](aircraft/README.md)                 | 3D aircraft geometry and model gestures                                                            |

Entry points and bundle names are listed in `scripts/build.mjs`. Rules: keep RU/EN/IT texts, relative GitHub Pages paths, accessibility and reduced motion. Related: [architecture](../docs/architecture.md), [SDD](../docs/SDD.md).
