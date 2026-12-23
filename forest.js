/* The forest: spruces made of blocks, painted once onto still layers.
   Only their position moves (scroll and mouse), so it costs almost nothing.
   The fireflies are the one thing redrawn each frame, from a small sprite. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = $("hero"), floor = $("floor"), grass = $("grass"), flies = $("flies");
  const layers = [...document.querySelectorAll("#wood canvas")];
  const EDGE = 40; // spare width each side for the mouse drift
  const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const density = () => Math.min(devicePixelRatio || 1, 2);

  function open(canvas, w, h) {
    const k = density();
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const c = canvas.getContext("2d");
    c.scale(k, k);
    return c;
  }

  // a spruce the way the game builds one: rings that widen, step back, widen again
  function spruce(c, x, base, u, rows) {
    const top = base - (rows + 1) * u;
    c.fillRect(x - u / 2, top, u, base - top + 1);
    let wide = 1, reach = 1;
    for (let r = 1; r <= rows; r++) {
      const w = wide * 2 + 1;
      c.fillRect(x - (w * u) / 2, top + r * u, w * u, u + 0.6);
      if (wide >= reach) { wide = Math.max(1, reach - 1); reach = Math.min(reach + 1, 5); } else wide++;
    }
  }

  function ridge(c, W, base, u, rand, gap, low, high) {
    for (let x = rand() * gap * u; x < W + gap * u; x += u * gap * (0.6 + rand() * 0.8)) {
      spruce(c, Math.round(x / u) * u, base, u, Math.round(low + rand() * (high - low)));
    }
  }

  let W = 0, H = 0, line = 0;
  function paint() {
    W = hero.clientWidth; H = hero.clientHeight; line = H - floor.offsetHeight;
    hero.style.setProperty("--floor", `${floor.offsetHeight}px`);
    const tall = W < H, w = W + EDGE * 2, gx = EDGE + W * (tall ? 0.5 : 0.76), gy = H * 0.46;
    const S = Math.max(8, Math.min(W * 0.0105, H * 0.02)); // one block, nearest spruces

    // light swallows whatever stands near it, which is what makes it read as mist
    const mist = (c, colour, r) => {
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, colour); g.addColorStop(1, "rgba(150, 190, 130, 0)");
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = g; c.fillRect(0, 0, w, H);
    };

    let c = open(layers[0], w, H);
    c.fillStyle = "#6E9F70"; ridge(c, w, line, S * 0.55, seeded(3), 6, 20, 38);
    mist(c, "rgba(208, 226, 164, 0.95)", H * 0.95);

    c = open(layers[1], w, H);
    c.fillStyle = "#44765A"; ridge(c, w, line, S * 0.8, seeded(8), 9, 13, 30);
    mist(c, "rgba(180, 208, 144, 0.85)", H * 0.85);

    c = open(layers[2], w, H);
    c.fillStyle = "#2A5643"; ridge(c, w, line, S, seeded(21), 15, 7, 20);
    mist(c, "rgba(140, 178, 116, 0.7)", H * 0.7);

    // tufts along the ground he stands on
    const gh = 22, q = 4, s = seeded(17);
    c = open(grass, W, gh);
    c.fillStyle = "#0E1D16";
    for (let x = 0; x < W; x += q) if (s() < 0.24) { const t = q * (1 + Math.floor(s() * s() * 4)); c.fillRect(x, gh - t, q, t); }

    const k = density();
    flies.width = Math.round(W * k); flies.height = Math.round(H * k);
  }

  // the two ridges further down: same trees, one flat colour
  function ridges() {
    document.querySelectorAll("canvas[data-ridge]").forEach((el) => {
      const w = document.documentElement.clientWidth, u = Math.max(5, Math.min(w * 0.0085, 13)), h = Math.round(u * 24);
      const c = open(el, w, h), rand = seeded(+el.dataset.seed);
      c.fillStyle = el.dataset.ridge;
      ridge(c, w, h - u, u, rand, 11, 5, 19);
      c.fillRect(0, h - u, w, u);
    });
  }

  /* ---------- drift ---------- */
  const DEPTH = [0.32, 0.22, 0.12], SIDE = [6, 14, 26];
  let mx = 0, sx = 0;
  function place() {
    if (scrollY > H) return;
    layers.forEach((el, i) => { el.style.transform = `translate3d(${(-sx * SIDE[i]).toFixed(2)}px, ${(scrollY * DEPTH[i]).toFixed(1)}px, 0)`; });
  }
  if (!still) {
    addEventListener("scroll", place, { passive: true });
    addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") mx = (e.clientX / innerWidth) * 2 - 1; }, { passive: true });
  }

  /* ---------- fireflies ---------- */
  const glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  {
    const c = glow.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255, 247, 205, 1)"); g.addColorStop(0.1, "rgba(251, 224, 130, 0.95)");
    g.addColorStop(0.28, "rgba(247, 213, 113, 0.28)"); g.addColorStop(1, "rgba(247, 213, 113, 0)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }
  const swarm = Array.from({ length: innerWidth < 700 ? 16 : 34 }, () => ({
    x: Math.random(), y: 0.2 + Math.random() * 0.78, size: 9 + Math.random() ** 2 * 24, a: Math.random() * 7, b: Math.random() * 7,
    speed: 0.12 + Math.random() * 0.2, blink: 0.5 + Math.random() * 0.8, way: Math.random() < 0.5 ? -1 : 1,
  }));
  const pen = flies.getContext("2d");
  let raf = 0, last = 0, seen = true;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05), t = now / 1000;
    last = now;
    const to = sx + (mx - sx) * (1 - Math.exp(-dt * 3));
    if (Math.abs(to - sx) > 0.0004) { sx = to; place(); }
    const k = flies.width / W;
    pen.setTransform(k, 0, 0, k, 0, 0);
    pen.clearRect(0, 0, W, H);
    for (const f of swarm) {
      f.x += f.way * f.speed * dt * 0.05;
      if (f.x < -0.03) f.x = 1.03; else if (f.x > 1.03) f.x = -0.03;
      const x = f.x * W + Math.sin(t * f.speed * 2.2 + f.a) * 34;
      const y = f.y * line + Math.sin(t * f.speed * 3.1 + f.b) * 22;
      pen.globalAlpha = Math.max(0, 0.5 + 0.5 * Math.sin(t * f.blink + f.a)) ** 1.6;
      pen.drawImage(glow, x - f.size / 2, y - f.size / 2, f.size, f.size);
    }
  }
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (!still && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  paint(); ridges(); place();
  let wait = 0;
  const again = () => { clearTimeout(wait); wait = setTimeout(() => { if (hero.clientWidth !== W || hero.clientHeight !== H || H - floor.offsetHeight !== line) paint(); ridges(); place(); }, 120); };
  addEventListener("resize", again);
  document.fonts?.ready.then(again);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
})();
