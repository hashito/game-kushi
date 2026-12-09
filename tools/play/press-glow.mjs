// 2.7.0: the run back in the dark - the charm she burns on 燻しの間's door lights the corridor orange
//   node tools/probe.mjs --public --query "scene=escape-doro" --out dir --steps tools/play/press-glow.mjs
export default async ({ G, sleep, log, shot }) => {
  await G(`(document.getElementById('start-btn').click(), 1)`); await sleep(3000);
  await G('(kc.candleOut = true, g.setLight(false), 1)'); await sleep(300);
  for (const [k, yaw] of [['ahead', Math.PI], ['door', -Math.PI / 2 - 0.5]]) {
    await G(`(g.fp.yaw = ${yaw}, g.fp.pitch = 0, 1)`); await sleep(2500);
    log(k, await G('({ press: [...kc.seals.values()].filter((s) => s.press).map((s) => s.def.id), light: +kc.pressLight.intensity.toFixed(2), mode: kc.gh.mode })'));
    await shot(`glow-${k}`);
  }
};
