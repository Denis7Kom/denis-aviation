import { createFluid, fluidQuality, type Fluid, type FluidImpulse } from './fluid.ts';

const desktopQuery = '(min-width: 951px) and (hover: hover) and (pointer: fine)';
const accessibilityQuery =
  '(prefers-reduced-motion: reduce), (prefers-contrast: more), (forced-colors: active)';
const idleMs = 4600;
// A decorative background does not need to compete with the interface at display refresh rate.
// A small tolerance permits 30 Hz on 60/120 Hz displays despite RAF timestamp jitter.
const frameIntervalMs = 1000 / 30;
const frameToleranceMs = 1.5;
const slowRenderMs = frameIntervalMs * 1.5;

// Decorative enhancement only: no form, navigation, auth, or storage changes.
export function mountRequestsFluid(makeFluid = createFluid) {
  if (document.body.dataset.page !== 'requests') return;
  const desktop = matchMedia(desktopQuery);
  const accessibility = matchMedia(accessibilityQuery);
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  let fluid: Fluid | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let raf: number | null = null;
  let failed = false;
  let suspended = false;
  // Do not allocate the most expensive tier during initial page load. Degrade rather
  // than raise the decorative GPU budget if the measured cadence cannot keep up.
  let quality = 1;
  let previous: { x: number; y: number } | null = null;
  let lastInput = 0,
    lastFrame = 0,
    slow = 0,
    measured = 0;
  let hue = 0;
  const pending: FluidImpulse[] = [];

  function allowed() {
    return (
      !failed &&
      !suspended &&
      !document.hidden &&
      desktop.matches &&
      !accessibility.matches &&
      window.DKAviation?.motion === true &&
      !document.documentElement.classList.contains('motion-off') &&
      !document.documentElement.classList.contains('light')
    );
  }
  function stopFrame() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    previous = null;
    pending.length = 0;
    lastFrame = lastInput = slow = measured = 0;
  }
  function dispose() {
    stopFrame();
    canvas?.removeEventListener('webglcontextlost', lost);
    fluid?.dispose();
    canvas?.remove();
    fluid = null;
    canvas = null;
  }
  function lost() {
    failed = true;
    dispose();
  }
  function ensureFluid() {
    if (fluid) return true;
    if (!allowed()) return false;
    const node = document.createElement('canvas');
    node.className = 'requests-fluid';
    node.setAttribute('aria-hidden', 'true');
    node.dataset.quality = String(quality);
    node.hidden = true;
    node.addEventListener('webglcontextlost', lost);
    canvas = node;
    try {
      fluid = makeFluid(node, window.innerWidth, window.innerHeight, fluidQuality[quality]!);
      document.body.prepend(node);
      return true;
    } catch {
      failed = true;
      dispose();
      return false;
    }
  }
  function render(now: number) {
    raf = null;
    if (!allowed()) {
      dispose();
      return;
    }
    if (!fluid || !canvas) return;
    if (now - lastInput >= idleMs) {
      fluid.clear();
      canvas.hidden = true;
      stopFrame();
      return;
    }
    const elapsed = lastFrame ? now - lastFrame : frameIntervalMs;
    if (elapsed < frameIntervalMs - frameToleranceMs) {
      raf = requestAnimationFrame(render);
      return;
    }
    lastFrame = now;
    // Measure actual solver steps, not skipped RAF callbacks. A normal capped 30 Hz
    // cadence and the next refresh after it aren't evidence of a slow GPU.
    measured++;
    if (elapsed > slowRenderMs) slow++;
    // If medium is consistently far behind, reduce it early so the decorative
    // effect doesn't itself drive the shared page to light mode during startup.
    const earlyDowngrade = quality > 0 && measured >= 8 && slow >= measured * 0.75;
    if (earlyDowngrade || measured >= 30) {
      if (earlyDowngrade || slow > measured * 0.45) {
        dispose();
        if (quality > 0) quality--;
        else failed = true;
        return;
      }
      measured = slow = 0;
    }
    const fade = Math.min(1, Math.max(0, (idleMs - (now - lastInput)) / 1200));
    try {
      fluid.step(Math.min(0.033, Math.max(0.001, elapsed / 1000)), pending.splice(0), fade);
      canvas.hidden = false;
      raf = requestAnimationFrame(render);
    } catch {
      failed = true;
      dispose();
    }
  }
  function pointer(event: PointerEvent) {
    if (!allowed() || event.pointerType !== 'mouse') return;
    const x = event.clientX / window.innerWidth;
    const y = 1 - event.clientY / window.innerHeight;
    if (x < 0 || x > 1 || y < 0 || y > 1) {
      previous = null;
      return;
    }
    const old = previous;
    previous = { x, y };
    if (!old || (old.x === x && old.y === y)) return;
    if (!ensureFluid()) return;
    // At most eight samples per frame, even when the pointer reports at 1000 Hz.
    hue += Math.min(0.6, Math.hypot(x - old.x, y - old.y) * 8);
    if (pending.length >= 8) pending.shift();
    pending.push({ x, y, dx: x - old.x, dy: y - old.y, hue });
    lastInput = performance.now();
    if (raf === null) raf = requestAnimationFrame(render);
  }
  function checkPreferences() {
    if (!allowed()) dispose();
  }
  // No touch or click handlers; the pointer listener never cancels a default action.
  window.addEventListener('pointermove', pointer, { ...options, passive: true });
  document.addEventListener(
    'pointerleave',
    () => {
      previous = null;
    },
    options,
  );
  window.addEventListener(
    'blur',
    () => {
      previous = null;
    },
    options,
  );
  window.addEventListener('resize', dispose, { ...options, passive: true });
  desktop.addEventListener('change', checkPreferences, options);
  accessibility.addEventListener('change', checkPreferences, options);
  document.addEventListener('aviation:motion', checkPreferences, options);
  document.addEventListener('aviation:light', checkPreferences, options);
  document.addEventListener('visibilitychange', checkPreferences, options);
  window.addEventListener(
    'pagehide',
    (event) => {
      suspended = true;
      dispose();
      if (!event.persisted) lifecycle.abort();
    },
    options,
  );
  window.addEventListener(
    'pageshow',
    () => {
      suspended = false;
    },
    options,
  );
  return () => {
    suspended = true;
    dispose();
    lifecycle.abort();
  };
}

if (typeof document !== 'undefined') mountRequestsFluid();
