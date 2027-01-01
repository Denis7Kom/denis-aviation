const HOUR_MS = 3_600_000;
const MINUTES_PER_HOUR = 60;
export const XP_PER_LEVEL = 300;
export const SKYCLUB_ECONOMY_VERSION = 2;

export const skyclubStatuses = [
  { status: 'Explorer', firstLevel: 1, discountPercent: 0 },
  { status: 'Bronze', firstLevel: 4, discountPercent: 5 },
  { status: 'Silver', firstLevel: 7, discountPercent: 10 },
  { status: 'Gold', firstLevel: 11, discountPercent: 15 },
  { status: 'Platinum', firstLevel: 16, discountPercent: 20 },
  { status: 'Diamond', firstLevel: 22, discountPercent: 25 },
  { status: 'Legend', firstLevel: 30, discountPercent: 30 },
];

const rates = {
  economy: { flat: 0, hourly: 0 },
  preferred: { flat: 20, hourly: 10 },
  extraLegroom: { flat: 40, hourly: 20 },
  exit: { flat: 60, hourly: 20 },
  premiumEconomy: { flat: 150, hourly: 50 },
  business: { flat: 250, hourly: 50 },
  first: { flat: 500, hourly: 100 },
};

const cabins = {
  economy: 'economy',
  comfort: 'premiumEconomy',
  business: 'business',
  first: 'first',
};
const attributes = {
  front: 'preferred',
  quiet: 'preferred',
  extraLegroom: 'extraLegroom',
  exit: 'exit',
};

export function skyclubProgress(xp) {
  if (!Number.isSafeInteger(xp) || xp < 0) throw new RangeError('xp');
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  const { status, discountPercent } = skyclubStatuses.findLast(
    ({ firstLevel }) => level >= firstLevel,
  );
  return { xp, level, status, discountPercent, levelXp: xp % XP_PER_LEVEL };
}

export function skyclubReward(durationMs) {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) throw new RangeError('duration');
  return {
    sm: Math.round((durationMs / HOUR_MS) * 100),
    xp: Math.round(100 + (durationMs / HOUR_MS) * 50),
  };
}

export function skyclubSeatPrice(seat, plannedMinutes, discountPercent, adminDiscountPercent = 0) {
  if (!Number.isInteger(plannedMinutes) || plannedMinutes < 1 || plannedMinutes > 1440)
    throw new RangeError('plannedMinutes');
  if (!skyclubStatuses.some((status) => status.discountPercent === discountPercent))
    throw new RangeError('discountPercent');
  if (
    !Number.isInteger(adminDiscountPercent) ||
    adminDiscountPercent < 0 ||
    adminDiscountPercent > 100
  )
    throw new RangeError('adminDiscountPercent');
  const effectiveDiscountPercent = Math.min(100, discountPercent + adminDiscountPercent);
  if (!Object.hasOwn(cabins, seat.cabin)) throw new RangeError('cabin');
  const candidates = [
    cabins[seat.cabin],
    ...seat.attributes
      .filter((attribute) => Object.hasOwn(attributes, attribute))
      .map((attribute) => attributes[attribute]),
  ];
  let tariff = 'economy';
  let numerator = 0;
  for (const candidate of candidates) {
    const { flat, hourly } = rates[candidate];
    const value = flat * MINUTES_PER_HOUR + hourly * plannedMinutes;
    if (value > numerator) {
      tariff = candidate;
      numerator = value;
    }
  }
  return {
    version: SKYCLUB_ECONOMY_VERSION,
    tariff,
    plannedMinutes,
    discountPercent,
    ...(adminDiscountPercent ? { adminDiscountPercent, effectiveDiscountPercent } : {}),
    baseSm: numerator / MINUTES_PER_HOUR,
    sm: Math.round((numerator * (100 - effectiveDiscountPercent)) / (MINUTES_PER_HOUR * 100)),
  };
}
