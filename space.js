/* Space in his greens. The planet, moon, ground and nebula are rendered ahead by
   _dev/render.py; here they are placed on still layers that only slide with the
   scroll and the mouse. The twinkling stars are the one thing redrawn each frame. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = $("hero"), floor = $("floor"), stars = $("stars");
  const layers = [...document.querySelectorAll("[data-layer]")];
  const EDGE = 40; // spare width each side for the mouse drift
  const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const density = () => Math.min(devicePixelRatio || 1, 2);

  function open(canvas, w, h) {
    const k = density();
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const c = canvas.getContext("2d");
    c.scale(k, k);
    c.imageSmoothingQuality = "high";
    return c;
  }

  /* ---------- rendered art ---------- */
  const art = {}, loading = [];
  for (const name of ["planet", "moon", "ground"]) {
    const im = new Image();
    im.src = `assets/${name}.webp?v=1`;
    loading.push(im.decode().then(() => { art[name] = im; }));
  }
  for (const file of ["nebula.webp", "skin.png", "cape-jungle-city.webp"]) {
    const im = new Image();
    im.src = `assets/${file}`;
    loading.push(im.decode());
  }
  // nothing shows until every piece is here, then the whole scene fades in at once
  Promise.race([Promise.allSettled(loading), new Promise((go) => setTimeout(go, 6000))]).then(() => {
    paint(); place();
    requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("is-in")));
    Promise.allSettled(loading).then(() => paint());
  });
  function stamp(c, im, cx, cy, w) {
    if (!im) return;
    const h = (w * im.naturalHeight) / im.naturalWidth;
    c.drawImage(im, cx - w / 2, cy - h / 2, w, h);
  }

  let W = 0, H = 0, line = 0;
  function paint() {
    W = hero.clientWidth; H = hero.clientHeight; line = H - floor.offsetHeight;
    hero.style.setProperty("--floor", `${floor.offsetHeight}px`);
    const tall = W < H && W <= 960, w = W + EDGE * 2;
    const R = tall ? Math.min(line * 0.46, W * 0.5) : Math.min(line * 0.63, W * 0.27);
    const cx = EDGE + W * (tall ? 0.56 : 0.795), cy = line - R * (tall ? 0.95 : 0.4);

    let c = open(layers[0], w, H);
    const g = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.7);
    g.addColorStop(0, "rgba(116, 174, 104, 0.34)"); g.addColorStop(0.4, "rgba(76, 145, 89, 0.12)"); g.addColorStop(1, "rgba(76, 145, 89, 0)");
    c.fillStyle = g; c.fillRect(0, 0, w, H);
    stamp(c, art.planet, cx, cy, R * 4.1);

    c = open(layers[1], w, H);
    const m = tall ? W * 0.065 : Math.min(H * 0.062, W * 0.04);
    stamp(c, art.moon, EDGE + W * (tall ? 0.13 : 0.2), H * (tall ? 0.16 : 0.27), m * 2.1);

    c = open(layers[2], w, H);
    if (art.ground) { // bottom edge on the line he stands on
      const gw = Math.max(w, tall ? 1000 : 1400), gh = (gw * art.ground.naturalHeight) / art.ground.naturalWidth;
      c.drawImage(art.ground, (w - gw) / 2, line - gh + 1, gw, gh);
    }

    const k = density();
    stars.width = Math.round(W * k); stars.height = Math.round(H * k);
    if (still) sky(0, 0);
  }

  // soft stars: one small glow, drawn at every size
  const dot = (rgb) => {
    const t = document.createElement("canvas");
    t.width = t.height = 32;
    const c = t.getContext("2d"), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, `rgba(${rgb}, 1)`); g.addColorStop(0.16, `rgba(${rgb}, 0.95)`); g.addColorStop(0.34, `rgba(${rgb}, 0.22)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    return t;
  };
  const DOTS = [dot("255, 255, 250"), dot("200, 236, 170"), dot("248, 214, 126")];

  // and faint ones behind the rest of the page: one tile, repeated
  {
    const t = document.createElement("canvas"), r = seeded(77);
    t.width = t.height = 1800;
    const c = t.getContext("2d");
    for (let i = 0; i < 190; i++) {
      const d = 4 + r() ** 5 * 15;
      c.globalAlpha = 0.25 + r() * 0.6;
      c.drawImage(DOTS[r() < 0.14 ? 2 : r() < 0.5 ? 1 : 0], r() * 1780, r() * 1780, d, d);
    }
    document.body.style.backgroundImage = `url(${t.toDataURL()})`;
    document.body.style.backgroundSize = "900px";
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
  const field = Array.from({ length: innerWidth < 700 ? 34 : 70 }, () => ({
    x: r(), y: 0.12 + r() * 0.78, size: 5 + r() ** 4 * 17, a: r() * 7, rate: 0.4 + r() * 1.3, low: 0.1 + r() * 0.3,
    dot: DOTS[r() < 0.14 ? 2 : r() < 0.5 ? 1 : 0],
  }));
  const pen = stars.getContext("2d");
  let fall = null, next = 3.5;
  function sky(t, dt) {
    const k = stars.width / W;
    pen.setTransform(k, 0, 0, k, 0, 0);
    pen.clearRect(0, 0, W, H);
    for (const s of field) {
      pen.globalAlpha = s.low + (0.95 - s.low) * (0.5 + 0.5 * Math.sin(t * s.rate + s.a)) ** 2;
      pen.drawImage(s.dot, s.x * W - sx * 3, s.y * line, s.size, s.size);
    }
    next -= dt;
    if (next <= 0 && !fall) fall = { x: W * (0.12 + Math.random() * 0.4), y: line * (0.05 + Math.random() * 0.2), age: 0 };
    if (fall) {
      fall.age += dt;
      const on = fall.age / 0.9;
      if (on >= 1) { fall = null; next = 6 + Math.random() * 6; return; }
      const reach = W * 0.2 + 120, x = fall.x + reach * on, y = fall.y + reach * 0.42 * on;
      const tail = 150 * Math.sin(on * Math.PI), g = pen.createLinearGradient(x, y, x - tail, y - tail * 0.42);
      g.addColorStop(0, "rgba(255, 255, 250, 0.95)"); g.addColorStop(0.25, "rgba(200, 236, 170, 0.4)"); g.addColorStop(1, "rgba(200, 236, 170, 0)");
      pen.globalAlpha = Math.sin(on * Math.PI);
      pen.strokeStyle = g; pen.lineWidth = 1.8; pen.lineCap = "round";
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x - tail, y - tail * 0.42); pen.stroke();
      pen.drawImage(DOTS[0], x - 6, y - 6, 12, 12);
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

  paint(); place();
  let wait = 0;
  const again = () => { clearTimeout(wait); wait = setTimeout(() => {
    if (hero.clientWidth !== W || hero.clientHeight !== H || H - floor.offsetHeight !== line) paint();
    place();
  }, 120); };
  addEventListener("resize", again);
  document.fonts?.ready.then(again);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
})();
