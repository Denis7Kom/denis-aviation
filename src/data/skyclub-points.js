const POINTS_PER_HOUR = 100;

// SkyClub Points: credited time in the sky in points (DA-FR-160). Tiers are counted by hours.
export function skyclubPoints(durationMs) {
  return Math.round((durationMs / 3_600_000) * POINTS_PER_HOUR);
}
