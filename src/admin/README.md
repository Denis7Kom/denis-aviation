# Admin page

The page of the administrator, `/admin/` (DA-FR-130, DA-FR-177). Bundled by `npm run build` into the root `admin-page.js`.

- `main.js`: sign-in, flight data, discount, SkyClub passengers, refresh every minute.
- `panel.js`: the side panel, one section at a time, counters and the summary (DA-FR-252, 253).
- `aboard.js`: the current and upcoming aircraft with their own passenger lists (DA-FR-390); the drawing is `src/booking/seat-map.js` in its manifest mode.
- `review.js`: correction of a flown ticket.
- `schedule.js`: «Мои рейсы», the flight planner of the owner (DA-FR-183, DA-FR-186).
- `copy.js`: texts in three languages and the line under a form.

The manifest uses a flat aircraft silhouette and seat outlines to avoid blurred filters on each cabin.

The Cabinet and Admin share the fixed enroute chart background in style.css. The chart is hidden in forced colors and high contrast.

Manual flight completion shows the permitted arrival range in UTC. A valid estimated arrival is prefilled and can be edited. A flight with no valid arrival minute yet shows when completion becomes available. For flights that started more than 24 hours ago, confirm or correct the historical arrival date and time.

Tests: `tests/admin-manifest.cjs`, `tests/admin-layout.cjs`, `tests/account-review-form.cjs`, `tests/flight-admin.cjs`.

Gates, closing of an uncertain flight and the pairing of the simulator are in the root `flight-admin.js`. The page only hides itself from others: the booking service and the Firestore rules check the owner.
