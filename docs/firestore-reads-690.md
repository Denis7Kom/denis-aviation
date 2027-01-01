# Reuse schedule and ranking reads across overlapping requests

DA-FR-183 to DA-FR-186, TCS-PLAN-02. The public schedule and release validation use one timetable snapshot. Concurrent ranking readers share the candidate load. Failed loads can be retried. tests/flight-schedule.cjs checks provider reads with a signed checklist. The empty admin planner skips live flight data. tests/skyclub-week-ranking.cjs checks two simultaneous leaderboard requests.

Verify with `npm run check`. The assertions count simulated provider calls. Measure the deployed effect over a full quota day. Roll back by redeploying the previous build. No data migration is required.
