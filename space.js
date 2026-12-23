/* Space in his greens: a ringed planet, a small moon and blocky ground, painted
   once onto still layers. Only their position moves (scroll and mouse), so it
   costs almost nothing. The stars are the one thing redrawn each frame. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = $("hero"), floor = $("floor"), rocks = $("rocks"), stars = $("stars");
  const layers = [...document.querySelectorAll("[data-layer]")];
  const EDGE = 40; // spare width each side for the mouse drift
  const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const density = () => Math.min(devicePixelRatio || 1, 2);
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

  function open(canvas, w, h) {
    const k = density();
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const c = canvas.getContext("2d");
    c.scale(k, k);
    c.imageSmoothingEnabled = false;
    return c;
  }

  /* ---------- planet, ring, moon: worked out one square pixel at a time ---------- */
  const GREENS = ["#0C2017", "#143325", "#1F4F38", "#30704A", "#4C9159", "#74AE68", "#9CC97F", "#C3DF9B"].map(hex);
  const GOLDS = ["#5B4A24", "#8E7234", "#C49F49", "#F0CD6C", "#FBE6A2"].map(hex);
  const pick = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))];

  function heavens(c, w, h, q, shade) {
    const cols = Math.ceil(w / q), rows = Math.ceil(h / q), art = new ImageData(cols, rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const px = shade((i + 0.5) * q, (j + 0.5) * q);
      if (px) art.data.set([px[0], px[1], px[2], px[3] ?? 255], (j * cols + i) * 4);
    }
    const small = document.createElement("canvas");
    small.width = cols; small.height = rows;
    small.getContext("2d").putImageData(art, 0, 0);
    c.drawImage(small, 0, 0, cols * q, rows * q);
  }

  const LIGHT = [0.52, -0.6, 0.61]; // from the upper right, so the name sits against the dark side
  function planet(cx, cy, R) {
    const TILT = 0.3, FLAT = 0.2, ct = Math.cos(TILT), st = Math.sin(TILT);
    return (x, y) => {
      const dx = (x - cx) / R, dy = (y - cy) / R, r2 = dx * dx + dy * dy;
      const along = dx * ct + dy * st, across = dy * ct - dx * st; // the ring climbs to the left
      const e = Math.hypot(along, across / FLAT);
      const ring = e > 1.32 && e < 1.98 && !(e > 1.6 && e < 1.66);
      if (ring && (across > 0 || r2 > 1)) {
        const tone = 0.38 + 0.3 * Math.sin(e * 23) + 0.28 * along;
        return [...pick(GOLDS, tone), e > 1.66 ? 190 : 255];
      }
      if (r2 > 1) return null;
      const z = Math.sqrt(1 - r2), lit = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + z * LIGHT[2]);
      const lat = across * 7 + Math.sin(along * 3.1 + across * 5) * 0.35;
      const band = Math.sin(lat * 1.7) * 0.075 + Math.sin(lat * 4.3 + 1) * 0.045;
      return pick(GREENS, 0.1 + lit * 0.82 + band * (0.4 + lit));
    };
  }
  function moon(cx, cy, R) {
    const holes = [[-0.3, -0.25, 0.27], [0.32, 0.12, 0.2], [-0.12, 0.48, 0.17], [0.3, -0.5, 0.13]];
    return (x, y) => {
      const dx = (x - cx) / R, dy = (y - cy) / R, r2 = dx * dx + dy * dy;
      if (r2 > 1) return null;
      const lit = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + Math.sqrt(1 - r2) * LIGHT[2]);
      return pick(GREENS, 0.12 + lit * 0.8 - (holes.some(([a, b, r]) => Math.hypot(dx - a, dy - b) < r) ? 0.16 : 0));
    };
  }

  // flat-topped hills, one block at a time
  function hills(c, w, base, u, rand, low, high) {
    let h = low + rand() * (high - low);
    for (let x = 0; x < w;) {
      const run = 1 + Math.floor(rand() * rand() * 7);
      c.fillRect(x, base - Math.round(h) * u, run * u + 0.6, Math.round(h) * u + 1);
      x += run * u;
      h += (rand() - 0.5) * (rand() < 0.16 ? high * 0.9 : 3);
      h = Math.max(low, Math.min(high, h));
    }
  }

  let W = 0, H = 0, line = 0;
  function paint() {
    W = hero.clientWidth; H = hero.clientHeight; line = H - floor.offsetHeight;
    hero.style.setProperty("--floor", `${floor.offsetHeight}px`);
    const tall = W < H && W <= 960, w = W + EDGE * 2;
    const u = Math.max(8, Math.round(Math.min(W * 0.0105, H * 0.02))), q = Math.max(3, Math.round(u / 3.4));
    const R = tall ? Math.min(line * 0.46, W * 0.5) : Math.min(line * 0.63, W * 0.27);
    const cx = EDGE + W * (tall ? 0.56 : 0.795), cy = line - R * (tall ? 0.95 : 0.4);

    let c = open(layers[0], w, H);
    const g = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.7);
    g.addColorStop(0, "rgba(116, 174, 104, 0.34)"); g.addColorStop(0.4, "rgba(76, 145, 89, 0.12)"); g.addColorStop(1, "rgba(76, 145, 89, 0)");
    c.fillStyle = g; c.fillRect(0, 0, w, H);
    heavens(c, w, line, q, planet(cx, cy, R));

    c = open(layers[1], w, H);
    const m = tall ? W * 0.065 : Math.min(H * 0.062, W * 0.04);
    heavens(c, w, line, q, moon(EDGE + W * (tall ? 0.13 : 0.2), H * (tall ? 0.16 : 0.27), m));
    c.fillStyle = "#1C4431"; hills(c, w, line, u, seeded(31), 2, 7);

    c = open(layers[2], w, H);
    c.fillStyle = "#142F23"; hills(c, w, line, u, seeded(12), 1, 4);

    // loose stones along the ground he stands on
    const gh = 16, p = 4, s = seeded(17);
    c = open(rocks, W, gh);
    c.fillStyle = "#0E1D16";
    for (let x = 0; x < W; x += p) if (s() < 0.055) {
      const n = 2 + Math.floor(s() * 5);
      c.fillRect(x, gh - p, n * p, p);
      if (n > 3) c.fillRect(x + p, gh - p * 2, (n - 2) * p, p);
      x += n * p;
    }

    const k = density();
    stars.width = Math.round(W * k); stars.height = Math.round(H * k);
    if (still) sky(0, 0);
  }

  // the edges of the green section: the same hills in one flat colour
  function ridges() {
    document.querySelectorAll("canvas[data-ridge]").forEach((el) => {
      const w = document.documentElement.clientWidth, u = Math.max(8, Math.min(Math.round(w * 0.0125), 20)), h = u * 11;
      const c = open(el, w, h);
      c.fillStyle = el.dataset.ridge;
      hills(c, w, h, u, seeded(+el.dataset.seed), 1, 9);
    });
  }

  // faint stars behind the rest of the page: one tile, repeated
  {
    const t = document.createElement("canvas"), r = seeded(77);
    t.width = t.height = 900;
    const c = t.getContext("2d");
    for (let i = 0; i < 85; i++) {
      const d = r() < 0.2 ? 3 : 2;
      c.fillStyle = r() < 0.14 ? "#F0CD6C" : "#C3DF9B";
      c.globalAlpha = 0.3 + r() * 0.5;
      c.fillRect(Math.floor(r() * 896), Math.floor(r() * 896), d, d);
    }
    document.body.style.backgroundImage = `url(${t.toDataURL()})`;
  }

  /* ---------- drift ---------- */
  const DEPTH = [0.3, 0.2, 0.1], SIDE = [5, 13, 26];
  let mx = 0, sx = 0;
  function place() {
    if (scrollY > H) return;
    layers.forEach((el, i) => { el.style.transform = `translate3d(${(-sx * SIDE[i]).toFixed(2)}px, ${(scrollY * DEPTH[i]).toFixed(1)}px, 0)`; });
  }
  if (!still) {
    addEventListener("scroll", place, { passive: true });
    addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") mx = (e.clientX / innerWidth) * 2 - 1; }, { passive: true });
  }

  /* ---------- stars, and now and then one that falls ---------- */
  const r = seeded(9);
  const field = Array.from({ length: innerWidth < 700 ? 80 : 170 }, () => ({
    x: r(), y: r(), size: r() < 0.12 ? 4 : r() < 0.45 ? 3 : 2, a: r() * 7, rate: 0.4 + r() * 1.3, low: 0.15 + r() * 0.4,
    colour: r() < 0.13 ? "#F0CD6C" : r() < 0.4 ? "#F1F5EC" : "#B4DB90",
  }));
  const pen = stars.getContext("2d");
  let fall = null, next = 3.5;
  function sky(t, dt) {
    const k = stars.width / W;
    pen.setTransform(k, 0, 0, k, 0, 0);
    pen.clearRect(0, 0, W, H);
    for (const s of field) {
      pen.globalAlpha = s.low + (0.95 - s.low) * (0.5 + 0.5 * Math.sin(t * s.rate + s.a)) ** 2;
      pen.fillStyle = s.colour;
      pen.fillRect(Math.round(s.x * W - sx * 2), Math.round(s.y * line), s.size, s.size);
    }
    next -= dt;
    if (next <= 0 && !fall) fall = { x: W * (0.12 + Math.random() * 0.4), y: line * (0.05 + Math.random() * 0.2), age: 0 };
    if (fall) {
      fall.age += dt;
      const on = fall.age / 0.9;
      if (on >= 1) { fall = null; next = 6 + Math.random() * 6; return; }
      const reach = W * 0.2 + 120, x = fall.x + reach * on, y = fall.y + reach * 0.42 * on;
      pen.fillStyle = "#F1F5EC";
      for (let i = 0; i < 16; i++) { // a tail of shrinking squares
        pen.globalAlpha = (1 - i / 16) * Math.sin(on * Math.PI);
        const d = i < 4 ? 4 : i < 9 ? 3 : 2;
        pen.fillRect(Math.round(x - i * 6), Math.round(y - i * 2.52), d, d);
      }
    }
  }
  let raf = 0, last = 0, seen = true;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const to = sx + (mx - sx) * (1 - Math.exp(-dt * 3));
    if (Math.abs(to - sx) > 0.0004) { sx = to; place(); }
    sky(now / 1000, dt);
  }
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (!still && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  paint(); ridges(); place();
  let wait = 0, wide = innerWidth;
  const again = () => { clearTimeout(wait); wait = setTimeout(() => {
    if (hero.clientWidth !== W || hero.clientHeight !== H || H - floor.offsetHeight !== line) paint();
    if (innerWidth !== wide) { wide = innerWidth; ridges(); }
    place();
  }, 120); };
  addEventListener("resize", again);
  document.fonts?.ready.then(again);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
})();
