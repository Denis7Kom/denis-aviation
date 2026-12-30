(() => {
  const el = document.getElementById('sky');
  const c = el.getContext('2d');
  if (!c) return;
  const sky = { w: 0, h: 0 };
  let phase = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  function drawSky() {
    c.clearRect(0, 0, sky.w, sky.h);
    for (let i = 0; i < (sky.w < 700 ? 25 : 55); i++) {
      const x = ((((i * 127.193) % 997) / 997 + phase * 0.000004 * (1 + (i % 3))) % 1) * sky.w,
        y = (((i * 271.71) % 991) / 991) * sky.h;
      c.globalAlpha = 0.17 + 0.1 * Math.sin(phase * 0.0004 + i);
      c.fillStyle = i % 9 === 0 ? '#c2ff8a' : '#b6dcff';
      c.fillRect(x, y, i % 7 === 0 ? 2 : 1, 1);
    }
    c.globalAlpha = 1;
  }
  function resize() {
    const { width, height } = el.getBoundingClientRect();
    // The stars are points of one pixel: more pixels cost time and show nothing (DA-FR-396).
    const ratio = 1;
    sky.w = width;
    sky.h = height;
    el.width = Math.max(1, Math.round(width * ratio));
    el.height = Math.max(1, Math.round(height * ratio));
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawSky();
  }
  function update() {
    if (visible && !document.hidden && window.DKAviation.motion && !window.DKAviation.light) {
      if (!raf) raf = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  }
  function tick(time) {
    raf = 0;
    if (!last) last = time;
    if (time - last >= 30) {
      phase += Math.min(time - last, 70);
      last = time;
      drawSky();
    }
    update();
  }
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(el);
  else addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(el);
  }
  document.addEventListener('aviation:motion', update);
  document.addEventListener('aviation:light', update);
  document.addEventListener('visibilitychange', update);
  update();
})();
