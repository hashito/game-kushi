#!/usr/bin/env node
// /dot-fps is a cleared game: every file it was served in 1.8.1 is still there, byte for byte (frozen/manifest.json).
//   node tools/check-frozen.mjs                    the built public/
//   node tools/check-frozen.mjs https://kushi.autoarticles.net
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const ROOT = path.resolve(import.meta.dirname, '..'), base = (process.argv[2] || '').replace(/[/]$/, '');
const { version, files } = JSON.parse(fs.readFileSync(path.join(ROOT, 'frozen/manifest.json'), 'utf8'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), list = Object.entries(files), bad = [];
const read = async (f) => {
  if (!base) return fs.readFileSync(path.join(ROOT, 'public', f));
  for (let k = 0; ; k++) { try { const r = await fetch(`${base}/${f.replace(/[/]index[.]html$/, '').split('/').map(encodeURIComponent).join('/')}`); if (!r.ok) throw new Error(`HTTP ${r.status}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (k > 2) throw e; } }
};
let i = 0;
await Promise.all(Array.from({ length: 12 }, async () => { while (i < list.length) { const [f, h] = list[i++]; try { if (sha(await read(f)) !== h) bad.push(`${f}: differs`); } catch (e) { bad.push(`${f}: ${e.message}`); } } }));
for (const b of bad.slice(0, 30)) console.log('  FAIL', b);
console.log(`${bad.length ? 'FAIL' : 'PASS'} frozen /dot-fps ${version}: ${list.length - bad.length} of ${list.length} files unchanged (${base || 'public/'})`);
process.exit(bad.length ? 1 : 0);
