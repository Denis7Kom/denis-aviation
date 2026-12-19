# System Design Document

Reference: DA-SDD · Version: 0.1.0 · Date: 2026-12-19 · Status: Draft · Owner: Denis7Kom

Baseline: 3.11.1 (60456ea5). Target: planned upgrade. Revision 0.1.0 establishes the initial review draft.

## AS-IS architecture

GitHub Pages serves index.html and requests.html. esbuild compiles src/main.js and imported modules into app.js; aircraft-renderer.js supplies WebGL and software depth rendering. Fleet and airport indices are persistent references. Geometry is independent of DOM and timers. Existing lifecycle, localization, logbook, radar and challenge share src/main.js. See architecture.md for geometry invariants.

Requests use Firebase Auth and Firestore. Direct writes are governed by firestore.rules; optional secureApi mode routes creates through callable functions. Cloudflare Worker uses D1 and scheduled polling for Telegram and FCM; Firebase Functions also contain optional trigger-based FCM delivery. Active configuration is unverified. GitHub Pages does not deploy cloud rules, functions or workers.

## TO-BE architecture

Physical directory index.html pages with shared build-time shell, page-specific JavaScript bundles and common design tokens. Keep existing request domain distinct from passenger booking. Shared auth/session, locale, relative project paths and service-worker scope. Preserve old anchors through documented migration. Progressive view transitions with fallback.

Proposed logical modules: navigation/shell, fleet/cabin, live feed adapter, flight lifecycle, weather adapter, gate resolver, booking service, ticket renderer, loyalty ledger, passenger read model, notification dispatcher, admin console. Names are conceptual until detailed design approval.

Trusted backend validates booking eligibility and unique flight/seat reservation in one atomic operation. Never trust client fare, flight phase, identity or loyalty totals. External data adapters cache observations and expose source/time/freshness. A stable flight identity survives reconnects. Completion requires reliable evidence or authorized review.

## Deployment and decisions

Retain static Pages. Evaluate existing Firebase and Cloudflare services before selecting the booking backend. Do not assume Functions are active or free. No billing change without owner approval. Separate deployment and rollback plans for static assets, rules, database migrations and workers. Phase 0 must pass regression tests before passenger implementation.

## Risks

External API fields and licenses unverified; gate and radio data may be absent; simulator scenery differs; polling may miss intermediate states; notification delivery may fail or duplicate; public leaderboard requires privacy controls. Telegram failure and browser-push issues #47–51 remain open. See RAD for requirements and ENGINEERING_BASELINE.md for evidence limitations.
