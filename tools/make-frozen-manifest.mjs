#!/usr/bin/env node
// One-off (2026-12-09): list every file the cleared /dot-fps (2.6.0, served by 2.6.1 ace0f13) can load, with its sha256,
// from a build of ace0f13, and check each against the live site. Writes frozen/manifest.json.
//   node tools/make-frozen-manifest.mjs <public dir of the ace0f13 build> [live url]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const ROOT = path.resolve(import.meta.dirname, '..'), PUB = path.resolve(process.argv[2]), live = (process.argv[3] || '').replace(/\/$/, '');
// the / and /dot pages and site files are not /dot-fps's; beta/ is the 2.6.1 β code
const skip = (f) => /^beta\//.test(f) || ['index.html', 'game.json', '404.html', 'robots.txt', 'sitemap.xml', 'og-image.png', 'dot/index.html', 'dot/game.json', 'dot/manifest.webmanifest', 'dot/pixel-items.json', 'dot/og-image.png'].includes(f);
const files = {};
for (const e of fs.readdirSync(PUB, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const f = path.relative(PUB, path.join(e.parentPath || e.path, e.name)).split(path.sep).join('/');
  if (skip(f)) continue;
  files[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(PUB, f))).digest('hex');
}
const list = Object.keys(files).sort(), bad = [];
if (live) {
  let i = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < list.length) { const f = list[i++];
    for (let k = 0; ; k++) { try { const r = await fetch(`${live}/${f.replace(/(^|\/)index\.html$/, '').split('/').map(encodeURIComponent).join('/')}`); if (!r.ok) throw new Error('HTTP ' + r.status);
      const h = crypto.createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'); if (h !== files[f]) bad.push(f + ': differs from live'); break; } catch (e) { if (k > 2) { bad.push(f + ': ' + e.message); break; } } } } }));
}
for (const b of bad) console.log('  ', b);
const out = { version: '2.6.0', commit: 'ace0f13', note: 'every file /dot-fps can load, as served by 2.6.1 (ace0f13); sha256', files: Object.fromEntries(list.map((f) => [f, files[f]])) };
fs.writeFileSync(path.join(ROOT, 'frozen/manifest.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`${list.length} files, ${bad.length} differ from ${live || '(no live check)'}`);
