// 2.7.0 live check: a short /dot-fps play (start, walk, [E] at 帳場), then the saves of /dot-fps, / and /dot stay apart
//   node tools/probe.mjs --url https://kushi.autoarticles.net --path dot-fps/ --out dir --steps tools/play/live-saves.mjs
export default async ({ p, G, sleep, log, shot }) => {
  await G(`(document.getElementById('start-btn').click(), 1)`); await sleep(5000); await shot('dotfps-start');
  log('dot-fps', await G('({ version: (g.data && g.data.game && g.data.game.version) || null, room: g.state.room, err: (window.__gfErrors || []).length })'));
  for (const k of ['KeyW', 'KeyD', 'KeyW']) { await p.key(k, 'down'); await sleep(900); await p.key(k, 'up'); }
  await sleep(1500); await shot('dotfps-walked');
  const keys = await G('Object.keys(localStorage).filter((k) => /kushi/.test(k)).sort()');
  log('keys', keys);
  log('save paths', await G(`Object.keys(localStorage).filter((k) => /kushi/.test(k) && /save/.test(k)).map((k) => k)`));
};
