# Design system

Reference: DA-DS · Version: 0.3.0 · Status: Describes the release with #479 · Date: 2026-12-30

This document describes the look of the site as it is built. The rules live in the style sheets; the [accessibility specification](ACCESSIBILITY_SPEC.md) has the limits that they must keep.

## Colours

The palette is one block at the start of [style.css](../style.css) and the only place with colour values (DA-FR-306). A name is a family and the lightness from 0 (black) to 100 (white); a letter tells two colours of the same lightness apart. The value is red, green and blue, so that a rule adds its own opacity:

```css
color: rgb(var(--blue-77));
background: rgb(var(--slate-11) / 0.8);
```

| Family | Colours | Lightness | Use                                    |
| ------ | ------- | --------- | -------------------------------------- |
| white  | 1       |           | Highlights and rims of glass           |
| black  | 1       |           | Shadows                                |
| slate  | 69      | 2–96      | Backgrounds, surfaces, text, borders   |
| blue   | 41      | 30–86     | Accent, buttons, links, active state   |
| violet | 15      | 5–86      | Dusk skies, tiers                      |
| plum   | 6       | 13–28     | Fills of cards, tiles and chosen items |
| rose   | 7       | 10–76     | Errors, livery                         |
| red    | 17      | 29–84     | Danger, cancelled                      |
| orange | 16      | 9–94      | Dusk skies, metals                     |
| amber  | 28      | 17–96     | Warnings, premium, metals              |
| sand   | 12      | 5–98      | Paper of the ticket                    |
| lime   | 7       | 13–94     | Emphasis, success, focus ring          |
| green  | 14      | 14–89     | Confirmed, released                    |

233 colours in all. The dark steps of slate and all of plum are a violet grey, so that cards belong to the dusk sky behind them. Most of the interface is slate, plum and blue; the rest are mostly drawings: skies, metals of the tiers, paper of the ticket, cabins.

Roles are names for the colours that the whole page shares. Prefer a role when it says what you mean:

| Role      | Value           | Meaning                                                     |
| --------- | --------------- | ----------------------------------------------------------- |
| `--bg`    | `slate-2`       | Page background                                             |
| `--panel` | `slate-5`       | Cards and surfaces                                          |
| `--ink`   | `slate-96`      | Primary text                                                |
| `--muted` | `slate-70`      | Secondary text                                              |
| `--blue`  | `blue-74`       | Accent                                                      |
| `--lime`  | `lime-94`       | Emphasis and focus ring                                     |
| `--line`  | `blue-79`, 15 % | Decorative line, not enough alone for the edge of a control |

Behind every page stands the sky above the clouds, `body::before` in `style.css` (DA-FR-397): the picture `assets/podium-sky.webp` under a shade. «Админка» puts its chart there. Text straight on the sky is `--muted` or lighter: a paler step falls under 4.5:1 at the horizon. Two pictures of waves, `assets/wave-far.svg` and `assets/wave-near.svg`, slide over it (DA-FR-398); they carry their own colours, because a picture cannot read the palette, and are absent on a weak device (`html.light`).

Three things to know before a change:

- `.air-ticket` gives `--blue` another value, and `.podium li` gives `--ink` another one. Inside them a role follows the block, a palette name does not.
- `var(--blue-77)` without `rgb()` is three numbers, not a colour, and the browser drops the rule.
- Not in the palette, because a variable cannot reach them: pictures inside `data:` addresses, what scripts draw on a canvas (radar, globe, aircraft, PDF of the ticket), and the colour of the browser bar in `head.html` and `manifest.webmanifest`.

To add a colour, look for a near one first. If there is none, add a line to its family; `tests/colour-tokens.cjs` refuses a colour past the palette, a name without a value and a colour without a use.

## Type

| Name     | Font                               | Use                            |
| -------- | ---------------------------------- | ------------------------------ |
| `--sans` | Manrope, from `vendor/fonts`       | Reading and interface          |
| `--mono` | IBM Plex Mono, from `vendor/fonts` | Codes, telemetry, small labels |

Body text is 15 px. No text is below 10 px (DA-FR-174), and `--text-min` raises small labels on touch screens. While the fonts load, `Manrope Room` and `Plex Mono Room` hold the same room (DA-FR-300).

## Shape, space and screens

- Touch targets: 44 px for main actions, never below 24 px.
- Radius: 99 px for pills, about 20 px for cards, 12 to 17 px for controls.
- Spacing has no variables yet: sizes are written in the rules. This is known debt, not a rule to copy.
- Widths in use: 380, 650, 760 and 950 px; below 951 px the main menu is a bar at the bottom. The bottom bar has a narrow exception at 390 px (#746): min-content tracks share space according to full translated labels, with a 4 px gap and 44 px minimum targets; at 340 px and below the Italian cabinet name can wrap to two aligned lines. Desktop and larger widths retain the existing arrangement.
- `touch.css` holds what depends on the finger, not on the width.

## Layers

| File                                       | Holds                                                   |
| ------------------------------------------ | ------------------------------------------------------- |
| `style.css`                                | Palette, roles, common blocks. Read first on every page |
| `site-guide.css`, `aviation-resources.css` | Guide and gallery folders; links of the pilot page      |
| `touch.css`                                | Touch screens                                           |
| `home.css`, `admin.css`, `requests.css`    | One page each                                           |
| `glass.css`                                | Glass over menus, windows and buttons. Read last        |
| `src/palette/palette.css`                  | Search window, part of `palette.js`                     |

Glass (DA-FR-268 to 271) lies only on controls and windows; cards with data stay calm. `style.css` keeps opaque colours for a browser without blur and for visitors who ask for less transparency or more contrast.

Buttons on the beige boarding-pass form keep their opaque paper-specific colours, including hover; secondary glass does not override them (#492, DA-A11Y-03).

Movement explains a block and is never needed to read it. «Анимация» in «Настройки» and the system setting for reduced motion switch it off.

## Components

| Component      | Where                             | Kinds and states                                                     |
| -------------- | --------------------------------- | -------------------------------------------------------------------- |
| Button         | `.button`                         | Default, `.primary`, `.danger`, `.text`; hover, focus, disabled      |
| Switch         | `.switch`                         | On, off; role `switch`                                               |
| Main menu      | `body > header`, `#navigation`    | Top bar; bottom bar below 951 px; current page                       |
| Cabinet button | `.nav-cabinet`                    | Guest, photo and first name of the signed-in user                    |
| Language list  | `.language`                       | Closed, open, current language; closes on Escape                     |
| Search window  | `palette.css`                     | Empty, results, nothing found                                        |
| Current flight | `.flight-card`                    | Idle, planned, in the air, landed, data unavailable                  |
| Cabin and seat | `.booking-scheme`, `.seat`        | Free, taken, chosen, by class. Draw it only inside `.booking-scheme` |
| Ticket         | `.air-ticket`, boarding pass      | Form, issued, cancelled                                              |
| Hint           | `.globe-hint`, hint of the hangar | Shown until the control is used                                      |
| Long list      | `.scroll-box`                     | Scrolls inside its block, fades at the hidden edge                   |
| Guide          | `.guide-invite`, `.guide-card`    | Invitation, stop                                                     |

## Pages

| Path            | Page                                                         |
| --------------- | ------------------------------------------------------------ |
| `./`            | Home                                                         |
| `flights/`      | Timetable, vote, tickets, events, request for a joint flight |
| `fleet/`        | Hangar, cabins, gallery                                      |
| `destinations/` | Airports, flight log, SID and STAR                           |
| `game/`         | Radar game and controller guides                             |
| `about/`        | Help, pilot, console, links, contacts                        |
| `account/`      | Cabinet: tickets, settings, SkyClub                          |
| `requests.html` | Requests and chat                                            |
| `admin/`        | «Админка» for the staff                                      |
| `privacy/`      | Privacy policy                                               |

Former addresses redirect; see [Multipage navigation](MULTIPAGE_NAVIGATION.md). The [mockups](mockups/README.md) are early concepts, not pictures of the site.

## Revision history

| Version | Date       | Change                                                                         |
| ------- | ---------- | ------------------------------------------------------------------------------ |
| 0.1.0   | 2026-12-20 | Draft before release 4.0                                                       |
| 0.2.0   | 2026-12-29 | Rewritten for the built site: palette, roles, layers, components, pages (#417) |

### Desktop navigation and paper ticket (#499)

The desktop hover marker moves over 240 ms with a bounded easing curve; it does not stretch and it retains its current target when layout is resized. Keyboard focus and touch drag remain supported; reduced-motion mode remains immediate. A paper-ticket action uses opaque blue-38 with white text, blue-30 on hover, and an opaque slate-45 disabled state. The general glass style does not apply to the ticket. Browser acceptance and production cache validation are separate from source checks.

### ARC signature identity (#723)

The owner selected Aerowing Arc: three exact filled airfoils and the outlined DENIS AVIATION wordmark. `src/data/arc-brand.js` holds the vector source; the generated shared header uses its dark version and the paper ticket/draft uses the light version. Only empty viewBox margin is cropped. No external font, raster animation, blocking overlay or sound. The existing same-origin page shell starts the decorative signature on a direct/external project arrival or an explicit reload (#730), but never on an internal link or history/restored page. An already painted logo or a tab in automatic light view uses a clearly visible 2.2-second transform-only sweep of the three airfoils and wordmark, with no animated clip or highlight and no rewind (#760). Before first paint in the ordinary view the original reveal runs. A previous session marker cannot suppress a reload or direct arrival; a suppressed start does not consume one. No inline script, CSP exception or new script request: 0.05–0.80 s trajectory, 0.22–1.42 s staggered airfoils, 0.91–1.63 s restrained clipped highlight, 0.98–2.20 s directional wordmark settling and hold. The normal static geometry occupies the same reserved space before, during and after; no replay on navigation or restored page. OS reduced motion, site motion off, high contrast or blocked storage all use the final still artwork immediately. Automatic light view is not a manual animation preference: it keeps the short transform-only signature, while the expensive normal reveal stops if light view activates during it. The accessible home link says Denis Aviation in RU/EN/IT; the SVG is decorative. Forced colors use current ink. Exact mask-safe PNGs stay at the existing paths, including the notification icon. Email header has the fixed public icon and readable text; no tracking pixel.

## Requests fluid cursor (#729)

The public requests page retains the same sky, cloud waves, header, opaque data cards and Liquid Glass controls. A transparent, non-interactive canvas behind the interface responds to the mouse using a GPU velocity field, semi-Lagrangian advection, divergence, iterative pressure projection and vorticity confinement. The color field uses blue, cyan and violet with bounded alpha (0.63) and relative luminance (0.05, below the WCAG 4.5:1 luminance ceiling for slate-70). It communicates no status.

Only a viewport from 951 px with a primary fine pointer and hover can create a WebGL context, and only after actual mouse movement. Touch-only devices and narrow viewports do not allocate a canvas or GPU resources. The global motion switch, reduced motion, high contrast, forced colors and measured light view disable it. The site currently has dark color tokens; the transparent layer does not change the existing color scheme, and the light performance view is not a light theme.

The solver uses local WebGL 2 with renderable RGBA16F; there is no external library or script request. The requests controller starts at the medium grid tier instead of the maximum, caps solver work near 30 Hz independently of display refresh, and downgrades after sustained slow solver intervals (over 50 ms). A strongly overloaded medium tier (at least six slow intervals in the first eight samples, or the same 75% threshold later) can reduce its workload sooner; the lowest tier retains the 30-sample fallback window. Skipped animation callbacks do not count as slow frames. If the lowest tier is still slow, the effect stays off for the visit. It clears and stops RAF after 4.6 seconds without movement; hidden documents, resize, disabled settings, pagehide and context loss release resources. BFCache restoration waits for another mouse movement. Missing WebGL or float targets, shader failure or context loss leaves the original sky.

Visual reference: [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation), whose [MIT license](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation/blob/master/LICENSE) was checked on 2027-01-02. The solver is independently authored; no upstream code or assets were copied. [WebGL 2 float render targets](https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float) document the capability gate. The decorative bundle is built from `src/motion/requests-fluid.ts` and `src/motion/fluid.ts` and is stamped by the existing build and PWA cache revision.

## Immediate generic content (DA-FR-278)

Ordinary blocks and list rows do not wait for IntersectionObserver or a staggered CSS animation, and native disclosures open immediately. The site still pauses expensive scenes offscreen, animates log figures and retains its intentional signature, ticket, seat and daily reward motion with existing accessibility controls.

## Compact narrow layouts (DA-FR-263 to 267)

At widths up to 950 px, Home and Flights use 36–44 px section spacing and tighter explore/help card gaps; the Requests form uses 14 px row gaps with the original 48 px fields and full consent/hints. The phone SkyClub tier climb uses 12 px gaps and retains all tiers, labels and the current-tier marker. Desktop spacing, the navigation, booking, seat schemes and administrator panels are unchanged.

## Text fit and concise instructions

The daily reward card preserves the approved title and countdown: a narrow content container moves the 44 px action below the icon and copy, and long words wrap inside their allocated column even with larger text. The Flights ticket help and Requests introduction retain the booking steps, virtual/no-real-payment statement, account requirement and chat instructions in shorter RU/EN/IT text. Consent and privacy copy are unchanged.
