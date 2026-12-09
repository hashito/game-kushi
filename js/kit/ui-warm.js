/* game-kit 9ac92396: js/ui-warm.js — edit in game-kit and run tools/kit-sync.js */
// Pre-paint of the standard UI (perf, docs/3d-stutter-guide.md "windows"): the FIRST open of a window costs 150-450 ms at 4x CPU even when its JS already ran once,
// because style / layout, the web-font glyphs and the image decode only happen when something is really PAINTED. Opening a window behind the title without a frame
// in between warms nothing. warmStandardUi() opens every standard window invisibly (body.gf-warming: opacity .001, no pointer events, no transitions), waits two real frames
// for each, closes it again and leaves no trace (no 'open' / 'close' events, no pause, nothing marked seen by the release notes).
//
//   await warmStandardUi({ wm, tm, pm, rn, inv, minigames: ['A_CLOCK', ...], minigame: (id) => promise, abortMinigame, owned: () => ids, steps: [async (h) => {...}] });
//   p.text = the characters the UI can show (corpusOf(data)): the web-font slices for them are loaded first (preloadFonts)
//   h = { frames, warm } : a game step opens its own windows with wm.open(...) inside, `await h.frames(2)`, wm.close()
//
// Called by game-core behind the title (after the boot steps). Pure helper `frames(n)` falls back to a timer when rAF does not run (hidden tab).
export const frames = (n = 2, max = 250) => new Promise((res) => {
  if (typeof requestAnimationFrame !== "function") return res();
  let left = n, done = false;
  const fin = () => { if (!done) { done = true; res(); } };
  const tick = () => { if (--left <= 0) fin(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setTimeout(fin, max * n);   // a background tab never fires rAF
});

// All distinct characters of every string in `obj` (a game's data/*.json): the text the UI can ever show.
export function corpusOf(obj) {
  const set = new Set();
  const walk = (v, d = 0) => {
    if (typeof v === "string") { for (const ch of v) set.add(ch); } else if (v && typeof v === "object" && d < 12) for (const k of Array.isArray(v) ? v : Object.values(v)) walk(k, d + 1);
  };
  walk(obj);
  return [...set].join("");
}

// Web fonts served as unicode-range slices (Google Fonts Noto Sans JP is ~120 of them) load a slice the first time a character of it is LAID OUT; every such
// load re-lays out the text and rasterises new glyphs in the middle of play. Loading every declared face for the characters the game can show, up front, removes
// that (the 'loading' status check is free when the font is a system font or already loaded). Returns the number of faces asked for.
export async function preloadFonts(text, { timeout = 8000 } = {}) {
  if (typeof document === "undefined" || !document.fonts || !text) return 0;
  const seen = new Set(), jobs = [];
  for (const f of document.fonts) {
    const d = `${f.style} ${f.weight} 16px "${f.family}"`;
    if (seen.has(d)) continue;
    seen.add(d);
    jobs.push(document.fonts.load(d, text).catch(() => []));
  }
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, timeout))]);
  return jobs.length;
}

// Decode the pictures the windows will show (inventory / journal thumbnails, document photos) before they are needed: a first open that has to fetch + decode
// a dozen JPEGs in the middle of play is a 200-800 ms hitch at 4x CPU. urls: strings; at most `limit`, `concurrency` at a time; never throws.
export async function decodeImages(urls, { limit = 80, concurrency = 4, timeout = 8000 } = {}) {
  if (typeof Image === "undefined" || !urls) return 0;
  const list = [...new Set(urls.filter((u) => typeof u === "string" && u))].slice(0, limit);
  let i = 0, n = 0;
  const one = async () => {
    while (i < list.length) {
      const im = new Image();
      im.decoding = "async";
      im.src = list[i++];
      try { if (im.decode) await im.decode(); n++; } catch { /* missing picture: the window shows its fallback */ }
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  await Promise.race([Promise.all(Array.from({ length: concurrency }, one)), new Promise((r) => setTimeout(r, timeout))]);
  return n;
}
// the picture urls named by data records (items / docs / things / entries: img, photo, image); a bare media id (the みる series' "img": "ph_family", resolved by the game) is not a url
const isUrl = (u) => /[/.:]/.test(u);
export function imagesOf(...lists) {
  const out = [];
  for (const l of lists) for (const r of Array.isArray(l) ? l : l && typeof l === "object" ? Object.values(l) : []) if (r && typeof r === "object") for (const k of ["img", "photo", "image"]) if (typeof r[k] === "string" && isUrl(r[k])) out.push(r[k]);
  return out;
}

export async function warmStandardUi(p = {}) {
  if (typeof document === "undefined") return { windows: 0 };
  if (p.text) await preloadFonts(p.text, { timeout: p.fontTimeout });
  if (p.images && p.images.length) await decodeImages(p.images, p.imageOpts);
  const { wm, tm, pm, rn, inv } = p;
  const body = document.body;
  const had = body.classList.contains("gf-warming");
  body.classList.add("gf-warming");
  let n = 0;
  const safe = async (fn) => { try { await fn(); } catch (e) { if (typeof console !== "undefined") console.warn("ui-warm:", e && e.message); } };
  try {
    if (wm) {
      await wm.warm(async () => {
        if (tm) {
          for (const t of tm.tabs) await safe(async () => { tm.open(t.id); n++; await frames(2); });
          if (inv && p.owned) {
            const ids = p.owned().slice(0, 3);
            await safe(async () => { tm.open(tm.tabs[0] ? tm.tabs[0].id : "items"); for (const id of ids) { inv.select(id); n++; await frames(1); } inv.select(null); });
          }
          tm.close();
        }
        if (pm) await safe(async () => { pm.open(); n++; await frames(2); wm.close(); });
        for (const step of p.steps || []) await safe(() => step({ frames, warm: true }));
        wm.close();
      });
    } else for (const step of p.steps || []) await safe(() => step({ frames, warm: true }));
    if (rn) await safe(async () => { rn.open({ warm: true }); n++; await frames(2); rn.close(); });
    if (p.minigame) {
      for (const id of p.minigames || []) await safe(async () => {
        const pr = p.minigame(id);
        n++;
        await frames(2);
        p.abortMinigame && p.abortMinigame();
        await Promise.race([pr, frames(1)]);
      });
    }
  } finally {
    if (!had) body.classList.remove("gf-warming");
  }
  return { windows: n };
}

// 1.47.3 (コトリバコ 1.6.0): the browser builds a GPU pipeline the first time it paints each KIND of thing (a gradient in a rounded clip, a blurred shadow, large
// glyphs, a filtered picture): with an empty shader cache (a first visit) that stops the whole page 1-3 s and shows in no long task. This paints a small sample of
// every look the style sheets can ask for, once, nearly transparent above the title, and waits until the frames run evenly again. Opt-in, from a game's warm steps:
//   ctx.warmSteps.push(() => warmStyles({ images: ['assets/img/x.jpg'] }))
const PAINT = ["background-image", "background-color", "border", "border-top", "border-bottom", "border-left", "border-radius", "box-shadow", "text-shadow", "filter", "backdrop-filter", "outline", "clip-path", "mask-image", "color", "opacity", "mix-blend-mode", "font-style", "font-weight", "letter-spacing", "writing-mode", "text-decoration"];
const SPECIAL = /gradient|shadow|filter|blur|radius|clip-path|mask|outline|writing-mode|blend/;
export function paintStyles(sheets) {   // the distinct paint declarations of the style sheets (pure but for CSSOM): no url(), nothing invisible
  const out = new Set();
  const walk = (rules) => {
    for (const r of rules || []) {
      if (r.style && r.selectorText) {
        const d = PAINT.map((k) => [k, r.style.getPropertyValue(k)]).filter(([k, v]) => v && !/url\(/.test(v) && !(k === "opacity" && Number(v) < 0.1));
        const css = d.map(([k, v]) => `${k}:${v}`).join(";");
        if (SPECIAL.test(css)) out.add(css);
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules);
    }
  };
  for (const s of sheets || []) { try { walk(s.cssRules); } catch { /* another origin */ } }
  return [...out];
}
export async function warmStyles({ images = [], batch = 0, max = 7000 } = {}) {
  if (typeof document === "undefined" || typeof requestAnimationFrame !== "function") return { styles: 0 };
  batch = batch || Math.max(40, Math.floor(innerWidth / 57) * Math.floor(innerHeight / 35));   // as many as the screen shows
  const t0 = performance.now(), list = paintStyles(document.styleSheets), box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden;opacity:.012;will-change:opacity;display:flex;flex-wrap:wrap;align-content:flex-start;gap:3px;font-size:15px";
  const frame = () => new Promise((r) => { const t = setTimeout(r, 4000); requestAnimationFrame((n) => { clearTimeout(t); r(n); }); });
  const calm = async () => { let even = 0, last = performance.now(); while (even < 2 && performance.now() - t0 < max) { await frame(); const n = performance.now(); even = n - last < 45 ? even + 1 : 0; last = n; } };
  document.body.appendChild(box);
  try {
    // as it stands, then growing in / fading (a window that opens: drawn through a scale and a half-clear group), then square (a 50 % radius is a circle only there)
    for (const move of ["", ";transform:scale(.97) translateY(2.5px);opacity:.6", ";width:26px;height:26px;font-size:12px"]) for (let i = 0; i < Math.max(1, list.length) && performance.now() - t0 < max; i += batch) {
      box.replaceChildren(...list.slice(i, i + batch).map((css) => { const e = document.createElement("div"); e.style.cssText = `${css};width:54px;height:32px;box-sizing:border-box;overflow:hidden${move}`; e.textContent = "永A"; return e; }));
      await calm();
    }
    // large letters, and pictures scaled into a rounded, darkened and a turned frame
    const big = [20, 34, 56, 96].map((s) => { const e = document.createElement("div"); e.style.cssText = `font-size:${s}px;line-height:1.1;font-weight:${s > 40 ? 700 : 400};text-shadow:0 2px 14px rgba(0,0,0,.8)`; e.textContent = "永い夜"; return e; });
    const pics = images.flatMap((src) => ["border-radius:6px", "filter:brightness(.8) saturate(.9);opacity:.6", "transform:rotate(1.5deg) scale(1.03)"].map((css) => { const e = document.createElement("img"); e.src = src; e.style.cssText = `width:220px;height:130px;object-fit:cover;${css}`; return e; }));
    await Promise.race([Promise.all(pics.map((e) => e.decode().catch(() => 0))), new Promise((r) => setTimeout(r, 2500))]);
    // line drawings (the icons): open, closed, dashed, filled, round
    const svg = [16, 24, 48].map((n) => { const e = document.createElement("div"); e.innerHTML = `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V5l9-2v18M13 5h6v15M3 20h18"/><path d="M6 9c3-5 9 4 12-1" stroke-dasharray="3 2"/><circle cx="10" cy="12" r="3"/><circle cx="16" cy="16" r="2" fill="#fff"/><path d="M4 4l5 2-3 4z" fill="#fff" stroke="none"/><rect x="5" y="14" width="8" height="5" rx="1.5"/></svg>`; return e; });
    box.replaceChildren(...big, ...svg, ...pics);
    await calm();
  } finally { box.remove(); }
  return { styles: list.length, ms: Math.round(performance.now() - t0) };
}
