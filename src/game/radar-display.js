// The scope's text and fine lines need native screen pixels. Bound the backing
// bitmap independently from decorative canvases, including in the light view.
const PIXELS = 1_500_000;
const MAX_SIDE = 4096;

export function radarBitmap(width, height, dpr, light = false) {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };
  const budget = light ? PIXELS / 2 : PIXELS;
  const scale = dpr > 0 && Number.isFinite(dpr) ? dpr : 1;
  const nativeWidth = Math.max(1, Math.round(width * scale));
  const nativeHeight = Math.max(1, Math.round(height * scale));
  if (nativeWidth <= MAX_SIDE && nativeHeight <= MAX_SIDE && nativeWidth * nativeHeight <= budget)
    return { width: nativeWidth, height: nativeHeight };
  const capped = Math.min(
    scale,
    Math.sqrt(budget / (width * height)),
    MAX_SIDE / width,
    MAX_SIDE / height,
  );
  return {
    width: Math.max(1, Math.floor(width * capped)),
    height: Math.max(1, Math.floor(height * capped)),
  };
}

export function radarFonts(width, radius) {
  return {
    scale: radius < 100 ? 9 : 10,
    traffic: width < 220 ? 9 : Math.max(10, Math.min(12, Math.floor(width / 38))),
    footer: 10,
  };
}
