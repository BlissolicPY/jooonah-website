/* Jooonah: the character, live numbers, copy button. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  /* ---------- the character ----------
     The first bit of scrolling turns him round, so his cape shows while he is still
     fully in view. Drag to spin him by hand; let go and he settles back. */
  const TAU = Math.PI * 2, FRONT = -0.5, CAPE = Math.PI + 0.3;
  const hero = $("hero"), el = $("heroStage"), canvas = $("heroFigure"), bar = $("bar");
  // the bottom edge of the canvas is just under his feet (see .hero__stage)
  const fig = new window.Figure(canvas, { centerY: 18.6, span: 38.6, pitch: 0.02, yaw: still ? FRONT : FRONT + Math.PI });
  const failed = () => { canvas.hidden = true; canvas.nextElementSibling.hidden = false; };
  canvas.addEventListener("figure:lost", failed);
  let arrived = still, drag = 0, held = null, x = 0;
  fig.ease = 2.6;
  fig.ready.then(() => setTimeout(() => { arrived = true; pose(); setTimeout(() => { fig.ease = 5; }, 1800); }, 350), failed);

  const pose = () => { if (arrived) fig.set(FRONT + Math.min(1, scrollY / (hero.offsetHeight * 0.15)) * (CAPE - FRONT) + drag); };
  el.addEventListener("pointerdown", (e) => { if (e.button) return; held = e.pointerId; x = e.clientX; el.setPointerCapture(held); });
  el.addEventListener("pointermove", (e) => { if (e.pointerId !== held) return; drag += (e.clientX - x) * 0.011; x = e.clientX; pose(); });
  ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, (e) => {
    if (e.pointerId !== held) return;
    held = null;
    fig.shown -= Math.round(drag / TAU) * TAU; // settle the short way round
    drag = 0;
    pose();
  }));
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const b = el.getBoundingClientRect();
    fig.look(clamp((e.clientX - b.left - b.width / 2) / (innerWidth * 0.5), -1, 1), clamp((e.clientY - b.top - b.height * 0.25) / (innerHeight * 0.6), -1, 1));
  }, { passive: true });
  const onScroll = () => { bar.classList.toggle("is-solid", scrollY > 24); pose(); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* ---------- live numbers ----------
     The page already carries real figures, so a dead source changes nothing.
     X has no working keyless source: that one is typed in _dev/gen.py. */
  const CHANNEL = "UCoODV9a8qjFYoN5lB9dzoSw";
  function short(n) { // three figures, cut like YouTube does, never rounded up
    if (n < 10_000) return n.toLocaleString("en-GB");
    const [v, s] = n >= 1e6 ? [1e6, "M"] : [1e3, "K"];
    const f = n / v >= 100 ? 1 : 10;
    return Math.floor((n * f) / v) / f + s;
  }
  const put = (key, n) => { n = Number(n); if (n > 0) document.querySelectorAll(`[data-${key}]`).forEach((e) => { e.textContent = short(n); }); };
  const get = (url) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  function numbers() {
    get(`https://api.socialcounts.org/youtube-live-subscriber-count/${CHANNEL}`).then((d) => {
      const c = d?.counters?.api;
      put("subs", c?.subscriberCount); put("views", c?.viewCount); put("videos", c?.videoCount);
    });
    get("https://discord.com/api/v10/invites/jona?with_counts=true").then((d) => { put("members", d?.approximate_member_count); put("online", d?.approximate_presence_count); });
  }
  numbers();
  setInterval(() => { if (!document.hidden) numbers(); }, 300_000);

  /* ---------- email ---------- */
  const copy = $("copy");
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("address").textContent.trim()); copy.textContent = "Copied"; }
    catch { getSelection().selectAllChildren($("address")); copy.textContent = "Press Ctrl+C"; }
    setTimeout(() => { copy.textContent = "Copy address"; }, 2000);
  });
})();
