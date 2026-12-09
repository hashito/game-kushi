#!/usr/bin/env node
// js/room-cull.js must not change a picture: in every room of the plan, from nine places, looking four ways, with the doors shut and with every door
// open, the scene is drawn twice in the same moment (culled / everything) and compared pixel by pixel.
//   node tools/check-room-cull.mjs <game-dir> [--root public] [--path dot-fps/] [--scene kagami] [--rooms A,B] [--shots dir]   (left: culled, right: everything)
// The game must have ctx.roomCull. Fails when more than 0.5 % of the pixels of a view differ (a hairline of light beside a shut sliding door is allowed); prints the draw calls saved per room.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d), dir = path.resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), port = 48000 + Math.floor(Math.random() * 900);
const server = spawn(process.execPath, [path.join(dir, 'tools/serve.js'), '--port', String(port), ...(arg('--root') === 'public' ? ['--public'] : [])], { stdio: 'ignore', cwd: dir });
const url = `http://127.0.0.1:${port}/${arg('--path', '')}`;
for (let i = 0; i < 50; i++) { if (await fetch(url).then((r) => r.ok).catch(() => false)) break; await sleep(100); }
const p = await launch({ width: 960, height: 540, dpr: 1 }); let bad = 0;
try {
  await p.goto(`${url}?scene=${arg('--scene', 'stage:L2')}`);
  await p.waitFor('window.__game && window.__game.state && window.__game.state.started && window.__game.roomCull', 120000); await sleep(3000);
  const rooms = JSON.parse(await p.eval('JSON.stringify(window.__game.data.plan.rooms.map((r) => r.id))')).filter((r) => !arg('--rooms') || arg('--rooms').split(',').includes(r));
  for (const doors of ['shut', 'open']) for (const id of rooms) {
    const r = JSON.parse(await p.eval(`(async () => {
      const g = window.__game, T = await import('three'), W = 320, H = 180, R = g.renderer, rt = window.__rcT || (window.__rcT = new T.WebGLRenderTarget(W, H)), room = g.data.plan.rooms.find((r) => r.id === '${id}');
      for (const d of g.world.doors.values()) { if (d.barrier || !d.mesh) continue; if ('${doors}' === 'open') { d.isOpen = true; if (d.look) d.look.visible = false; } else { if (d.look) d.look.visible = true; d.close && d.close(); d.snap && d.snap(0); } }
      const cam = g.camera.clone(), y = g.world.yOf(room.id) + 1.5, out = { worst: 0, at: '', views: 0, calls: 0, all: 0 }, a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4), r0 = g.state.room, t0 = R.getRenderTarget();
      cam.rotation.order = 'YXZ'; cam.aspect = W / H; cam.updateProjectionMatrix(); g.state.room = room.id;
      g.roomCull.update(5);
      const draw = (buf) => { R.setRenderTarget(rt); R.clear(); R.render(g.scene, cam); const c = R.info.render.calls; R.readRenderTargetPixels(rt, 0, 0, W, H, buf); return c; };
      for (const fx of [0.12, 0.5, 0.88]) for (const fz of [0.12, 0.5, 0.88]) for (let k = 0; k < 4; k++) {
        cam.position.set(Math.min(room.x + room.w - 0.4, Math.max(room.x + 0.4, room.x + room.w * fx)), y, Math.min(room.z + room.d - 0.4, Math.max(room.z + 0.4, room.z + room.d * fz))); cam.rotation.set(-0.06, k * Math.PI / 2 + 0.3, 0); cam.updateMatrixWorld(true);
        g.roomCull.off(false); out.calls += draw(a); g.roomCull.off(true); out.all += draw(b); out.views++;
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
        if (n / (W * H) > out.worst) { out.worst = n / (W * H); out.at = [cam.position.x.toFixed(2), cam.position.z.toFixed(2), k].join(' '); if (n / (W * H) > 0.005) { const c = document.createElement('canvas'); c.width = W * 2; c.height = H; const x = c.getContext('2d'); [a, b].forEach((buf, q) => { const d = x.createImageData(W, H); for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) for (let z = 0; z < 4; z++) d.data[(yy * W + xx) * 4 + z] = z === 3 ? 255 : Math.min(255, buf[((H - 1 - yy) * W + xx) * 4 + z] * 2); x.putImageData(d, q * W, 0); }); out.png = c.toDataURL('image/jpeg', 0.9); } }
      }
      g.roomCull.off(false); g.state.room = r0; R.setRenderTarget(t0); return JSON.stringify(out); })()`));
    const ok = r.worst <= 0.005; if (!ok) bad++;
    if (!ok && r.png && arg('--shots')) { fs.mkdirSync(arg('--shots'), { recursive: true }); fs.writeFileSync(path.join(arg('--shots'), `${doors}-${id}.jpg`), Buffer.from(r.png.split(',')[1], 'base64')); }
    console.log(`${ok ? 'ok   ' : 'ERROR'} ${doors.padEnd(4)} ${id.padEnd(10)} calls ${Math.round(r.all / r.views)} -> ${Math.round(r.calls / r.views)}  differs ${(r.worst * 100).toFixed(2)} % ${ok ? '' : `at ${r.at}`}`);
  }
} catch (e) { console.log('ERROR', e.message); bad++; } finally { await p.close(); server.kill(); }
console.log(bad ? `check-room-cull: ${bad} view set(s) differ` : 'check-room-cull: ok'); process.exit(bad ? 1 : 0);
