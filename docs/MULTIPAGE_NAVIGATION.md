# Multipage navigation

[Issue #67](https://github.com/Denis7Kom/denis-aviation/issues/67) addresses DA-FR-100 and the navigation parts of DA-NFR-001, DA-NFR-002 and DA-NFR-007. The public pages are static directory indexes on the existing GitHub Pages project. The route table applies beneath the Pages project path and at the root of a static preview.

## Routes and former entry points

| Page         | Public path     | Existing content and links                                                                                                                                              |
| ------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home         | `./`            | Hero, flight experience and site introduction. `#main`, `#experience` and `#site-intro` still resolve on Home.                                                          |
| Flights      | `flights/`      | Logbook, route replay, flight challenge and simulated radar. `#logbook` and `#atc` move here.                                                                           |
| Fleet        | `fleet/`        | Interactive hangar. `#flying` moves here.                                                                                                                               |
| Destinations | `destinations/` | Airport network, map and airport browser. `#airports` moves here.                                                                                                       |
| Gallery      | `gallery/`      | Gallery folders and lightbox. `#gallery` moves here.                                                                                                                    |
| About        | `about/`        | Pilot profile, credentials, projects and command console. `#about`, `#projects` and `#gsx-documents` move here.                                                         |
| Resources    | `resources/`    | Aviation reference links and simulation guidance. `#resources` and the resource category anchors move here.                                                             |
| Contact      | `contact/`      | Contact links, request entry points and the email fallback form. `#contact` and `#booking` move here.                                                                   |
| Requests     | `requests.html` | Existing sign-in, request submission, status, chat and owner administration. The `?type=atc`, `?request=…`, `#new-request` and `#list-panel` destinations are retained. |

Home maps old fragments also when opened as `index.html`. The mapped fragment and search parameters travel to the destination with history replacement. Native relative links support direct access, refresh and back/forward. The Flights and Fleet links use stable existing indices in `?route=` and `?aircraft=`, respectively. The About console links to those pages for replay and hangar commands. SkyClub, passenger accounts and passenger administration follow the existing roadmap gates.

At widths up to 480 px the hero signature spans the full width; the scroll link and UTC clock sit in a second row, with the caption kept above the fixed navigation dock. The desktop hero remains unchanged (#610).

## Build and runtime

- Edit the route registry and templates in `src/pages/`. Run `npm run build` and commit the generated public HTML and bundles. `npm run build:check` compares the generated output with the checkout. The release script regenerates every version label, and the Cloudflare packaging check includes every directory page.
- The public shell shares language, motion preference, keyboard navigation and the site guide. Every page uses the same content-revised style.css URL; the offline shell stores one copy, not a separate copy for Home/Flights, Cabinet, and other pages (#612). Requests continues to use the same language preference and Firebase Auth session on the same origin. Authentication, Firestore queries and authorization retain the existing request implementation.
- Home loads its sky animation. Flights, Fleet and Destinations initialize the canvas and controls present on their page. Fleet loads the aircraft renderer, Flights and Destinations load the geographic texture data, and Gallery loads the photo catalog. Photos keep their lazy loading. About loads its own console bundle.
- Same-origin public navigation can use [cross-document view transitions](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@view-transition) where supported. Links work with static navigation and the motion preference can disable animation.

## PWA, release and rollback

The service worker registers relative to the shared script, so nested entry points keep the project scope and manifest start URL. It caches the public directory pages and the assets needed by their shells. It uses the network first and falls back to the corresponding public page by path. The request HTML and Firebase request data stay on the online path. The build stamps script and stylesheet URLs with a content revision, including a separate revision for on-demand bundles, and derives the service-worker cache name from the generated pages and public assets. A content change therefore creates a fresh cache even when the SemVer release PR is delayed. New online pages request new asset URLs while an older worker is still active; old tabs keep the normal safe worker lifecycle (no forced reload during a reservation). The existing worker continues controlling its clients until they close, then the new worker activates and removes older caches with the project prefix.

For an approved rollback, revert the migration through a reviewed pull request. Coordinate the restored static HTML, scripts and a fresh service-worker cache revision in the same release. Check the restored routes, close the site's remaining tabs to exercise worker activation, and reopen online and offline. Preserve Firebase configuration, private request records and backup branches.

See the [acceptance scenarios](TEST_STRATEGY.md#regression-and-authorization) and the [test report](test/TEST_REPORT.md).

## Navigation groups (#132)

The header has Home and four menus over the same pages: Flights (log, Simulation, hangar, destinations, gallery), SkyClub (booking, club), About the pilot (about, resources, contact) and «Кабинет» (account overview and tickets, requests with their latest status, language and animation controls). No page address changed. «Simulation» links to the flight challenge and radar section (`flights/#atc`).

## Navigation as in mockup E (#149)

The header holds four plain links (Home, Flights, SkyClub, About the pilot) and a «Кабинет» pill. The pill opens a menu with the account overview, requests with the latest status, tickets, profile and settings, then language and animation rows. A second row of tabs under the header lists the pages of the current section. On screens up to 950 px the links become a fixed bottom bar and the Cabinet menu opens upward. The pill shows the initials of the signed-in account; the menu starts with name and email, shows the number of active requests next to «Мои заявки» and ends with «Выйти». A guest sees «Гость» and a «Войти через Google» link. Not yet done against the mockup: the ticket counter and a toggle switch for animation.

## Sections as long pages (#162)

Den (21.12.2026) removed the second row of tabs. Each section is one long page:

- Flights (`flights/`): Game (the radar game, former Simulation, `#simulation`, `#atc`), log and route replay (`#logbook`), hangar (`#flying`), destinations (`#airports`), gallery (`#gallery`).
- SkyClub (`skyclub/`): booking of the current flight with the top three (`#sim-reservations`), then the club (`#club`). Old `booking/` → `skyclub/#sim-reservations` (#169).
- About the pilot (`about/`): pilot (`#about`), resources (`#resources`), contacts (`#contact`, `#booking`), privacy policy (`#privacy`).
- «Кабинет» (`account/`): overview, requests (`#requests`), tickets (`#tickets`), profile (`#profile`).

The route registry marks the parts with `parts` (a page may list itself to set its own place in the order); the build joins their fragments and scripts into the parent page and writes a small redirect page at each old address (`fleet/` → `flights/#flying`, `destinations/` → `flights/#airports`, `gallery/` → `flights/#gallery`, `resources/` → `about/#resources`, `contact/` → `about/#contact`, `privacy/` → `about/#privacy`). The redirect page keeps its search parameters and fragment and has a plain link for browsers without scripts. Its script is the same on every redirect page and reads the target from the `meta refresh` tag, so no route value is written into code (#175). The flight scripts start each part by the `data-parts` list of the page, not by its name.

## One button, one place, one name (#415)

Owner, 29.12.2026: four tiles of the «Кабинет» menu led to two pages, and different buttons led to the same place. «Кабинет» was a menu and a page at once, and the menu repeated the contents of the page.

| Control                | Before                                               | After                                                            |
| ---------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| «Кабинет»              | Menu with four tiles                                 | `account/`; the nearest ticket and the newest request at the top |
| Requests               | «Мои заявки» in the menu, the cabinet and the search | «Полететь вместе» everywhere, `requests.html`                    |
| Site guide             | Menu and «Справка»                                   | «Справка» and the invitation                                     |
| Language               | Menu                                                 | Header                                                           |
| Animation              | Menu                                                 | «Настройки» in `account/`                                        |
| «Админка», signing out | Menu                                                 | Top of `account/`                                                |
| Bottom bar             | Home, Flights, Aircraft, Routes, Cabinet             | Flights, Aircraft, Routes, Game, Cabinet                         |

No address changes. The page of requests keeps the form and the list on one screen (DA-FR-256).

## The help page spread over the sections (#444)

Owner, 29.12.2026, notes «Denis Aviation — заметки для реализации»: whole blocks move, their inside stays. No address changes.

| Block                                | Before                    | After                                             | Old anchors that lead there                                                   |
| ------------------------------------ | ------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------- |
| How to buy a ticket                  | `about/`                  | `flights/`, after the booking                     | `#how-to-buy` is new                                                          |
| Pilot, certificates                  | `about/#about`            | Home, after the card of the pilot                 | `#about`, `#gsx-documents`                                                    |
| Console, Airline Manager             | `about/#projects`         | Home                                              | `#projects`                                                                   |
| Contacts                             | `about/#contact`          | Home, at the end                                  | `#contact`, `contact/`                                                        |
| SimBrief, Flight Helper Bot          | `about/#resources`        | `flights/#planning-links`                         |                                                                               |
| Planespotters.net, Aeroflot          | `about/#resource-ref`     | `fleet/`                                          | `#resource-ref`                                                               |
| Charts, Flightradar24, Volanta       | `about/#resource-nav`     | `destinations/`                                   | `#resource-nav`                                                               |
| Simulators, networks, add-ons, rules | `about/#resources`        | `game/`                                           | `#resources`, `resources/`, `#resource-net`, `#resource-sim`, `#resource-reg` |
| General help                         | `about/`                  | `about/`: a short page with links to the parts    | `#help`                                                                       |
| «?» in the header                    | Header                    | «Справка» at the bottom of every page             |                                                                               |
| «Кабинет»                            | Link to the top of a page | Menu of the profile, each item opens its own part |                                                                               |

`src/data/resources.mjs` is the only list of links to other sites. The build draws the groups at the end of their section.
