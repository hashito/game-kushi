// Weight of fixed moments, the same in every version since 2.6.1 (2.7.0: compared with a checkout of the older one, run in turn on the same machine):
//   SC=genkan node tools/probe.mjs --query "qa=1&scene=genkan" --out <dir> --steps tools/play/weight.mjs        (one JSON line: WEIGHT {...})
// first: the first seconds after the start button; walk: 8 s of turning and walking; win: the first opening of the menu. Frame intervals in ms; cpu = script time
// of one frame (update + render); calls / programs from the renderer.
export default async (api) => {
  const { p, G, sleep, log } = api;
  await G(`(() => { const F = (window.__F = { t: [], on: true, long: [] }); let l = performance.now(); const k = (n) => { F.t.push(+(n - l).toFixed(1)); l = n; if (F.on) requestAnimationFrame(k); }; requestAnimationFrame(k);
    try { new PerformanceObserver((e) => { for (const x of e.getEntries()) F.long.push(Math.round(x.duration)); }).observe({ entryTypes: ['longtask'] }); } catch { /* */ }
    const R = g.renderer, r0 = R.render.bind(R); F.cpu = []; let acc = 0, calls = 0, fr = 0; R.render = (s, c) => { const a = performance.now(); r0(s, c); acc += performance.now() - a; calls += R.info.render.calls; };
    const tick = () => { if (fr++) F.cpu.push([+acc.toFixed(2), calls]); acc = 0; calls = 0; requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  const take = () => G(`(() => { const F = window.__F, t = F.t.splice(0), c = F.cpu.splice(0), L = F.long.splice(0), q = (a, k) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * k))] : 0; }; const cp = c.map((x) => x[0]), cl = c.map((x) => x[1]);
    return { n: t.length, fps: +(1000 * t.length / t.reduce((a, b) => a + b, 1)).toFixed(1), p50: q(t, 0.5), p95: q(t, 0.95), max: Math.max(0, ...t), over50: t.filter((x) => x > 50).length, longest: Math.max(0, ...L), cpu50: q(cp, 0.5), cpu95: q(cp, 0.95), calls: q(cl, 0.5) }; })()`);
  const out = { scene: process.env.SC || '', programs0: await G('g.renderer.info.programs.length') };
  await take(); await G(`(document.getElementById('start-btn').click(), 1)`); await sleep(5000); out.first = await take();
  for (let i = 0; i < 12 && (await G('g.blocked()')); i++) { await G(`(([...document.querySelectorAll('.wm-layer .btn.primary, .gf-mo-card button')].find((b) => b.offsetParent) || { click() {} }).click(), 1)`); await sleep(350); }
  await sleep(1000); await take();
  for (let i = 0; i < 16; i++) { await G(`(g.fp.yaw += 0.4, 1)`); await p.key('KeyW', 'down'); await sleep(420); await p.key('KeyW', 'up'); await sleep(60); }
  out.walk = await take(); await p.key('Tab'); await sleep(1800); out.win = await take();
  out.programs = await G('g.renderer.info.programs.length'); out.geo = await G('g.renderer.info.memory.geometries'); out.tex = await G('g.renderer.info.memory.textures');
  log('WEIGHT', JSON.stringify(out));
};
