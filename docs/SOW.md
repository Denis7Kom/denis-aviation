# Statement of Work

Reference: DA-SOW · Version: 0.1.0 · Date: 2026-12-19 · Status: Draft · Owner: Denis7Kom

Baseline: 3.11.1 (60456ea5). Target: planned upgrade. Revision 0.1.0 establishes the initial review draft.

## Purpose

Maintain the existing aviation portfolio and evolve it into a multipage aviation and passenger experience without losing existing functionality.

## Scope

Phase 0: hybrid multipage navigation, shared design system, localization, PWA and regression preservation. Phase 1: live VATSIM status and flight lifecycle, radio, gates and METAR. Phase 2: cabin configurations, free bookings and tickets. Phase 3: passenger profiles, SkyClub, visited airports, leaderboard and notifications. Administration and security span every phase. Restore Telegram delivery and address existing push issues #47–51 in a separately scoped maintenance stream.

## Exclusions

Real travel, real payment processing, airline affiliation, unauthorized paid cloud services and unapproved production changes. Documentation does not authorize implementation.

## Deliverables and acceptance

English engineering documents, diagrams, mockups, traceable requirements and test specifications; future issues only for outstanding work. Each implementation increment requires owner-approved scope, a dedicated branch and PR, documented checks and rollback considerations. Existing functionality must remain available.

## Constraints and stakeholders

Owner: Denis7Kom; actors: visitor, authenticated requester, passenger and administrator. GitHub Pages remains the hosting target; backend choice and quotas must be validated. UI remains RU/EN/IT. See RAD and SDD for detailed scope.
