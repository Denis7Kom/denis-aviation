# Accessibility specification

Reference: DA-A11Y · Version: 0.2.0 · Status: In use

Target: WCAG 2.2 AA ([W3C Recommendation](https://www.w3.org/TR/WCAG22/), [WAI quick reference](https://www.w3.org/WAI/WCAG22/quickref/)). The run of 2026-12-29 is at the end of this document; it covers a part of the cases and is not a statement of conformance. These requirements extend DA-NFR-001, 002, 007 and apply to new and migrated pages, all three locales, account and administrator journeys.

## Requirements and acceptance

| ID         | Design requirement                                                                                                                                                                              | WCAG reference                                   | Verification |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------ |
| DA-A11Y-01 | Semantic page regions, meaningful heading order, skip navigation, labels and correct page/content language.                                                                                     | 1.3.1, 2.4.1, 2.4.6, 3.1.1, 3.1.2                | A11Y-01      |
| DA-A11Y-02 | All essential actions work with keyboard; focus is visible, ordered, never trapped, and not hidden behind overlays.                                                                             | 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11               | A11Y-02      |
| DA-A11Y-03 | Text contrast at least 4.5:1 for ordinary text and 3:1 for large text; meaningful component boundaries and graphics meet applicable 3:1 requirements. Color is never the sole status indicator. | 1.4.1, 1.4.3, 1.4.11                             | A11Y-03      |
| DA-A11Y-04 | Support text resizing to 200% and reflow at 320 CSS px, except genuinely two-dimensional content that retains an equivalent accessible interaction.                                             | 1.4.4, 1.4.10, 1.4.12                            | A11Y-04      |
| DA-A11Y-05 | Pointer targets meet the 24 CSS px minimum or applicable exceptions; design preference 44 px for primary touch actions. No essential drag-only interaction.                                     | 2.5.7, 2.5.8                                     | A11Y-05      |
| DA-A11Y-06 | Provide text equivalents for meaningful images, chart/map data and 3D aircraft controls. Decorative assets do not clutter accessible names.                                                     | 1.1.1, 4.1.2                                     | A11Y-06      |
| DA-A11Y-07 | Errors identify affected inputs, offer correction guidance and preserve valid entries. Status changes are announced appropriately without excessive live updates.                               | 3.3.1, 3.3.2, 3.3.3, 4.1.3                       | A11Y-07      |
| DA-A11Y-08 | Auth and booking support paste/autofill, avoid unnecessary repeated input, preserve a clear confirmation and recovery path.                                                                     | 3.3.7, 3.3.8                                     | A11Y-08      |
| DA-A11Y-09 | Respect reduced-motion preference. Nonessential ticket/transition effects have an equivalent static result, and automatically moving content can be paused where required.                      | 2.2.2, 2.3.1; product reduced-motion requirement | A11Y-09      |
| DA-A11Y-10 | UI text, names, errors and status announcements are complete in RU/EN/IT, including admin and mobile workflows.                                                                                 | 3.1.1, 3.1.2; product localization requirement   | A11Y-10      |

## Component design

- Mobile navigation: named menu button, expanded state, coherent focus order and return on close. Use native links for navigation. Do not rely on hover.
- Seat selection: native controls with accessible seat ID, class, position, attributes and occupancy; visible selected/available/occupied/exit-row states with text or symbols. Offer equivalent seat list with filters if the visual grid is complex. Explain unavailable choices and provide a clear selection summary.
- Booking steps: step and progress text, persistent previous/next actions, labelled fields, errors associated with the relevant inputs, review before submission, prevent accidental duplicate requests and restore focus after failure or success. No animation-only information.
- Map and aircraft visualization: descriptive text and selectable airport/aircraft list; independent keyboard-friendly controls. Preserve the existing flight tools while adding alternatives for essential actions.
- Live data: use restrained announcements for meaningful state changes, not continuous telemetry. Distinguish stale, missing and offline with text; keep the interface stable as observations update.
- Requests and admin: status text alongside color, clearly labelled filters, tables with headings, accessible alternatives on narrow viewports, explicit confirmation where necessary.
- Ticket: legible text, semantic grouping, compact disclaimer and accessible plain text equivalent. Do not require printed output or animation to understand the result.

## Test protocol

| Case    | Expected evidence                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| A11Y-01 | Inspect landmarks, page title, headings, language attributes and control names.                                                              |
| A11Y-02 | Tab and Shift+Tab through navigation, forms, seat selection, account and admin; test Escape and focus restoration for overlays.              |
| A11Y-03 | Measure actual rendered colors including error/disabled/selected/focus states; confirm status remains distinguishable without color.         |
| A11Y-04 | Inspect 320, 390, 768 and desktop widths; 200% text resizing, 400% browser zoom, text spacing. Record legitimate two-dimensional exceptions. |
| A11Y-05 | Measure controls, inspect spacing and exercise touch and keyboard alternatives for dragging.                                                 |
| A11Y-06 | Test accessible names and text/list equivalents with screen reader; verify charts, map and 3D alternatives.                                  |
| A11Y-07 | Submit invalid and failed requests/bookings; verify field error, announcement, recovery, focus and retained values.                          |
| A11Y-08 | Exercise sign-in, autofill, repeated inputs, review and retry. Record third-party provider constraints.                                      |
| A11Y-09 | Test reduced-motion OS preference and pause/stop where applicable; verify confirmation remains clear.                                        |
| A11Y-10 | Inspect RU/EN/IT at narrow viewport and with screen reader; verify translated labels, status and text expansion.                             |

Run automated accessibility scans on representative pages and states, then manual keyboard, screen reader and responsive checks. Suggested matrix: Chromium/Firefox desktop, Safari/VoiceOver where available, Android/TalkBack and iOS/VoiceOver. Record actual versions and results. Automated scans alone do not prove WCAG conformance.

## Run of 2026-12-29 (#417)

Chromium, a guest, Russian, ten pages at 1440 and 390 px, and on Home also the open language list and the search window. Reduced motion was on, other hosts were closed.

| Case              | Result                                                                                                                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A11Y-01           | axe-core: no violations of its WCAG 2.2 A and AA rules except one kind, see below. Partly executed: the headings were not read by hand                                                                                                        |
| A11Y-02           | Tab goes through every page to its end, no trap, a visible mark on each stop. The skip link, Escape and the return of the focus work in the language list and the search window. Fixed: the bottom bar could cover the element with the focus |
| A11Y-03           | Texts over pictures, gradients and glass measured by the pixels behind them. Fixed: comment of the console 4.0, number of the aircraft 4.1, note of SkyClub 3.4, labels of gallery folders on a phone                                         |
| A11Y-04           | No page is wider than the screen at 320 px. Fixed: «Маршруты» was 426 px wide. Text at 200 % and text spacing not executed                                                                                                                    |
| A11Y-09           | The run itself used reduced motion. Pause and stop not executed                                                                                                                                                                               |
| A11Y-05 to 08, 10 | Not executed beyond the rules of axe-core                                                                                                                                                                                                     |

Known and left: axe-core reports `label-content-name-mismatch` (2.5.3) for the search button, because the hint «Ctrl K» is on the button and not in its name, and for the link of requests, whose name joins its two lines with a full stop. Decorations below 4.5:1: three dots of the console, the label «NIGHT FLIGHT» on the first screen, hidden from screen readers.

Not executed: signed-in cabinet, purchase, «Админка» with rights, English and Italian, a screen reader, Firefox, Safari and a real phone.
