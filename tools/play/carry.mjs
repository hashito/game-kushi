// 2.7.0: a save made by an older build goes on in this one.
//   CARRY_OUT=save.json PLAY_UPTO=L4 node tools/probe.mjs --public --qa --out dir --steps tools/play/carry.mjs   (in the old build: play, then keep its save)
//   CARRY_IN=save.json node tools/probe.mjs --public --qa --out dir --steps tools/play/carry.mjs                  (in this build: つづきから with it)
import fs from 'node:fs';
import { helpers } from './lib.mjs';
export default async (api) => {
  const { p, G, sleep, log, shot, base } = api, H = helpers(api);
  const st = () => G('({ tasks: g.state.tasks.join(" "), inv: g.state.inv.join(" "), fuda: kc.fuda, peeled: kc.peeled.join(" "), room: g.state.room, mode: kc.gh && kc.gh.mode, ver: g.manifest.version })');
  if (process.env.CARRY_OUT) {
    const full = (await import('./full.mjs')).default;
    try { await full(api); } catch (e) { log('play stopped:', String(e.message).slice(0, 120)); }
    await sleep(1500); await G('(g.save && g.save(), 1)');
    const dump = await G('JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => /kushi/.test(k)).map((k) => [k, localStorage.getItem(k)])))');
    fs.writeFileSync(process.env.CARRY_OUT, dump); log('saved', Object.keys(JSON.parse(dump)).join(' '), JSON.stringify(await st()));
    return;
  }
  const dump = JSON.parse(fs.readFileSync(process.env.CARRY_IN, 'utf8'));
  await G(`(Object.entries(${JSON.stringify(dump)}).forEach(([k, v]) => localStorage.setItem(k, v)), 1)`);
  await p.goto(base + '?qa=1'); await p.waitFor("document.getElementById('continue-btn') && !document.getElementById('start-btn').disabled", 120000);
  await shot('title-continue');
  await G(`(document.getElementById('continue-btn').click(), 1)`); await sleep(3000); await H.idle();
  const b = await st(); log('after', JSON.stringify(b)); await shot('after-resume');
  await H.walkTo(b.room === 'OKUMURO' ? 2.6 : 3.0, b.room === 'OKUMURO' ? -21 : 2.0).catch((e) => log('walk', e.message)); await sleep(1500); await shot('walked');
  log('errors', JSON.stringify(api.errors()));
};
