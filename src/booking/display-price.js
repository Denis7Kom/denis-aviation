// Display the two whole-mile values, without modifying the server's quote or hold.
export function displaySkyMiles(price) {
  const base = Math.round(price.baseSm);
  const total = Math.round(price.sm);
  return { base: base + ' SM', total: total + ' SM', showBase: base !== total };
}
