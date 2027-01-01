import { skyclubSeatPrice } from '../data/skyclub-economy.js';

// Display the two whole-mile values, without modifying the server's quote or hold.
export function displaySkyMiles(price) {
  const base = Math.round(price.baseSm);
  const total = Math.round(price.sm);
  return { base: base + ' SM', total: total + ' SM', showBase: base !== total };
}

// The service stores both discounts and their cap; older tickets only have the status discount.
export const effectiveSkyMilesDiscount = (price) =>
  price.effectiveDiscountPercent ??
  Math.min(100, (price.discountPercent ?? 0) + (price.adminDiscountPercent ?? 0));

// A preview is an estimate, never a quote or a permission to reserve.
export function draftSkyMiles({ price, seat, minutes, statusDiscount, adminDiscount }) {
  const value =
    price ??
    (seat && minutes ? skyclubSeatPrice(seat, minutes, statusDiscount, adminDiscount) : null);
  if (!value) return null;
  const displayed = displaySkyMiles(value);
  const percent = effectiveSkyMilesDiscount(value);
  return {
    ...displayed,
    discount: displayed.showBase && percent > 0 ? '−' + percent + '%' : '',
    estimated: !price,
  };
}
