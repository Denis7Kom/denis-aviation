# Denis Komarov — Aviation

Personal site of a VATSIM pilot: the live flight, simulator tickets with a seat scheme, a passenger
club, the recorded flight log, eight procedural aircraft, a flight game and flight requests.
Tickets are a game: the price is fictional and nothing is paid.

[Open the website](https://denis7kom.github.io/denis-aviation/)

<img src="assets/hero-night.webp" width="900" alt="Night hero of the denis-aviation website">

**Highlights**

- **Live flight.** Home shows the current or the nearest planned VATSIM flight with its phase, arrival estimate, radio, controllers and airport weather. The booking service follows the flight from the public VATSIM feed. [Data sources and refresh](docs/LIVE_FLIGHT_SOURCE_REVIEW.md). An optional [collector for MSFS 2020](docs/FLIGHT_COLLECTOR.md) adds stands and exact block times.
- **Tickets.** The passenger chooses a seat on the scheme of the aircraft (versioned [cabins](docs/CABIN_LAYOUTS_DESIGN.md)) and gets a boarding pass, also as PDF and by email. The [booking service](docs/BOOKING_SERVICE.md) counts the fare and keeps each seat for one passenger.
- **Cabinet and SkyClub.** Private tickets, journeys, hours, tiers and visited airports. The server credits eligible completed journeys once, from verified flight timing or an explicit owner completion; failed batches remain recoverable. See [account design and recovery](docs/PASSENGER_ACCOUNT.md).
- **Administrator page.** The owner sees the aircraft with its passengers, sets gates and the discount, answers requests and corrects flights.
- **Aircraft renderer.** Eight procedural aircraft drawn with WebGL, with a depth-buffered 2D canvas fallback when WebGL is off ([`aircraft-renderer.js`](aircraft-renderer.js)).
- **Flight requests.** Firebase Authentication and Cloud Firestore. Access rules are tested in the Firestore emulator and in CI ([`firestore.rules`](firestore.rules), [verification](#verification)).
- **Notifications.** A Cloudflare Worker sends new requests to the owner's Telegram; the owner confirmed the delivery on 21 December 2026 (issue #66, closed). Passengers choose Telegram, email or browser push. The browser push still waits for a check with a signed-in account (issues #48, #50 and #51) ([`telegram-notifier`](telegram-notifier/README.md)).
- **Security review.** Findings, fixes and remaining deployment checks are written down ([`docs/security-review.md`](docs/security-review.md)).
- **Offline-ready.** Web app manifest and service worker ([`sw.js`](sw.js)).

Solo project by Denis Komarov: IFATC specialist (Tower and Ground) and VATSIM pilot.

## Development

Requires Node.js 24.12 or later (see `.nvmrc`). Python 3 is used only for the local static server.

```sh
npm ci
npm run build
npm run dev
```

Open `http://localhost:4173`. GitHub Pages serves the committed static files; the
published website does not need Node.js at runtime. Sign-in, requests and
the Cabinet load the Firebase JavaScript SDK; they and the tickets require a network connection. The site also uses hosted fonts.

## Commands

| Command                        | Purpose                                                     |
| ------------------------------ | ----------------------------------------------------------- |
| `npm run build`                | Generate browser bundles and public pages                   |
| `npm run build:check`          | Fail if generated bundles or pages differ from source       |
| `npm run format`               | Format the configured source, tests and documentation       |
| `npm run types`                | Check the types of the TypeScript modules                   |
| `npm run check`                | Check releases, generated files, formatting and regressions |
| `npm run test:firestore-rules` | Test Firestore rules against a local emulator               |
| `npm run dev`                  | Serve the repository on port 4173                           |

Run `npm run build` after editing `src/` and commit the source with the generated bundles and HTML.
Edit the templates and JavaScript sources directly. See the [multipage route and cache guide](docs/MULTIPAGE_NAVIGATION.md). The files `requests.js`, `request-status.js` and
`flight-admin.js` are sources that are served directly; they are not generated from `src/`.

## Versioning

Automatic stable versioning began at `3.5.0`. What each version brought is in the [changelog](CHANGELOG.md). On a successful main-branch CI run,
version automation classifies commits since the previous automatic release. A
`feat:` commit increases MINOR, `fix:` and other user-facing changes increase PATCH,
and `type!:` or a `BREAKING CHANGE:` footer increases MAJOR. The highest change
wins. Conventional `docs:`, `test:`, `ci:`, `build:`, `chore:` and `refactor:`
commits do not create a release. Unrecognized commit subjects default to PATCH.

Versions follow SemVer 2.0.0, including multi-digit components, prerelease identifiers
and build metadata. Automatic releases advance stable versions only. The workflow
updates the package files, all site labels, the PWA cache and the reviewed HTML
fixture together, opens a release pull request, and requests protected auto-merge
after dispatching the release checks. Required review, deployment and branch rules
remain in force. After merge, the workflow requests a GitHub Pages build, verifies
the Cloudflare deployment, and publishes the tag and release. Existing tags are not
modified. Rerunning the same successful CI run does not bump the version twice.
If a push races a newer commit, the stale run is skipped and the newer successful
CI run handles the outstanding changes.

## Structure

```text
src/
  main.js                Fleet, airport network, flight replay and flight demo
  pages/                 Page templates, route registry and command console
  home/                  First screen, map and radar game of Home
  live-flight/           VATSIM feed, weather, controllers and arrival estimate
  flight-lifecycle/      Phases of the flight, gates and their Firestore records
  booking/               Seat scheme, ticket and boarding pass
  account/               Cabinet, SkyClub, sign-in and settings
  admin/                 Administrator page
  events/                Calendar of VATSIM events
  aircraft/geometry.js   Airframe profiles, meshes and lamp attachment geometry
  data/aircraft.js       Fleet definitions with stable indices
  data/                  Airports, flights, cabins and fare factors
scripts/                 Build and test entry points
tests/                  Geometry, rendering and flight-simulation regressions
requests.html           Flight requests of the passenger and of the administrator
requests.js             Firebase authentication, request handling and browser alerts
requests.css            Flight-request page styles
firestore.rules         Version-controlled Firestore rules; deploy separately in Firebase
booking-service/        Cloudflare Worker of tickets, club and flight tracking; deployed by hand
telegram-notifier/      Scheduled notices (Telegram, email, push) with D1 state; deployed with the site
tools/flight-collector/ Optional MSFS 2020 collector for the owner's computer
vendor/gsap/            Animation library, kept in the repository
aircraft-renderer.js    WebGL, depth-buffer fallback and cached wireframe renderer
app.js, *-page.js       Generated browser bundles
index.html              Published Home page
*/index.html            Published directory pages
page-shell.js           Shared public navigation, locale and motion behavior
style.css               Published styles and responsive layouts
assets/                 Photographs and documents
```

See [architecture and invariants](docs/architecture.md) before changing aircraft geometry
or the animation loop. The [request and notification guide](docs/requests-and-notifications.md)
describes access rules, the browser alert and its limitations in Russian. The separate
[Telegram Worker guide](telegram-notifier/README.md) covers configuration and troubleshooting.
[QA_CHECKLIST.md](QA_CHECKLIST.md) covers manual checks, and the
[security review](docs/security-review.md) records the remaining deployment checks.

## Engineering documentation

See the [documentation index](docs/README.md), [contribution workflow](CONTRIBUTING.md), [working agreement](docs/TEAM_CONTRACT.md), [Scrum-inspired process](docs/SCRUM.md), [accessibility target](ACCESSIBILITY.md), and [support guidance](SUPPORT.md). Requirements start in the [RAD](docs/RAD.md); open work is in the [issues](https://github.com/Denis7Kom/denis-aviation/issues).

## Verification

Tests run in Node.js without a browser. They cover mesh validity, moving parts,
glazing clearance, navigation-light attachment, depth occlusion, wireframe caching
flight-game rules, request UI behaviour and the Telegram Worker's mocked integrations.
The flight and rendering tests extract functions from the **shipped bundle** using a
JavaScript parser, so formatting and braces inside strings do not break fixtures.

A separate preservation contract checks that the structural refactor retains the
original authored statements, data, renderer and published HTML/CSS. Local resource
checks also catch missing images, documents and scripts before deployment. Browser checks
remain necessary for visual appearance, responsive layout and GPU/driver differences.
The request tests use mocks: they do not test deployed Firestore Security Rules, Google
authentication or actual browser/Telegram delivery. Verify those separately as described
in the request guide and QA checklist.

The separate Firestore rules suite uses Java 17, an isolated demo project and the
Firestore emulator. It tests the rules in this repository, including direct attempts to
read or cancel another user's request, but does not inspect deployed Firebase rules:

```sh
npm ci --prefix tests/firestore-security --ignore-scripts
curl -fLsS https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar -o /tmp/firestore-emulator-v1.19.8.jar
FIRESTORE_EMULATOR_JAR=/tmp/firestore-emulator-v1.19.8.jar npm run test:firestore-rules
```

The runner checks the emulator JAR's SHA-256, binds it to localhost on port 8088 and
refuses to use an already-running service. GitHub Actions runs the same suite. The test
package pins a patched `@grpc/grpc-js` version for its Node-only Firebase dependency.

## Copyright

Text, design, images and source materials are covered by [LICENSE](LICENSE).
Reuse requires prior permission from the author.
