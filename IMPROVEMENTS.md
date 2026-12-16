# Improvement proposals — Denis Aviation

These suggestions build on the existing WebGL renderer, Firebase/Firestore integration, PWA, build process and tests. They are proposals rather than completed features.

## High priority
- Continue splitting the large source module src/main.js into focused modules for flight state, UI, route data and animation. Edit sources and rebuild app.js; do not treat the generated bundle as the source.
- Extend existing tests around booking, chat, access rules, recovery after connectivity loss and aircraft geometry. Test actual deployed Firestore rules separately from repository copies.
- Measure rendering frame time and page load on desktop and mobile. Keep the WebGL fallback and reduced-motion support when improving visuals.
- Validate flight data, route sources and update timestamps; clearly label simulations and any imported third-party data.

## Next
- Improve aircraft model proportions, winglets, landing gear and animated control surfaces. Compare against licensed references and maintain visual regression checks.
- Enhance the existing flight network with route details and filtering. A map or globe is optional; evaluate download size, data licensing and performance.
- Consider a local desktop companion for MSFS telemetry through the SimConnect SDK, starting with a small read-only prototype and documented Windows/simulator requirements.
- Add a documented recovery and backup procedure for application data and configuration; avoid publishing service credentials.

## Language and architecture
Introduce TypeScript gradually in new or isolated modules. Rust/WASM is an optional experiment for measured CPU-heavy calculations; do not assume faster performance without benchmarking. Tauri is an option if a desktop companion has concrete local integration needs.
