#!/usr/bin/env node
// The last step of `npm run build` (after tools/build-site.js and tools/build-dot.mjs). The first-person dot version /dot-fps is a
// cleared game (Game-fleet portal/data/stable.json, 2.6.0): it keeps every file it could load in 2.6.1, at the same address, byte
// for byte (frozen/manifest.json: path -> sha256, checked against the live site on 2026-12-09). So
//   public/beta/…   the β versions of now (/ and /dot): js, css, data, assets, vendor, the dot layer (beta/dot/), game.json
//                   public/index.html has <base href="/beta/">, public/dot/ holds only its page, game.json and manifest
//   public/…        the 2.6.1 files of frozen/manifest.json, rebuilt from the commit named there and checked against the hashes
// Any frozen file that is missing or differs stops the build. tools/check-frozen.mjs checks a site (local or live) the same way.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..'), PUB = path.join(ROOT, 'public'), BETA = path.join(PUB, 'beta');
const { commit, version, files } = JSON.parse(fs.readFileSync(path.join(ROOT, 'frozen/manifest.json'), 'utf8'));
const stop = (m) => { console.error(`build-frozen: ${m}`); process.exit(1); };
if (!fs.existsSync(path.join(PUB, 'dot', 'index.html'))) stop('run tools/build-site.js and tools/build-dot.mjs first');
const walk = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath || e.path, e.name));
const SHARED = /^\/?(assets|data|js|css|vendor|dot)\//;
const toBeta = (v) => {   // the kit resolves some game.json paths against the page, not its <base>
  if (typeof v === 'string') return SHARED.test(v) ? `/beta/${v.replace(/^\//, '')}` : v;
  if (Array.isArray(v)) return v.map(toBeta);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toBeta(x)])) : v;
};
// absolute addresses inside the dot layer's code and the dot page ('/js/kit/x.js', "/css/kit.css", `/assets/photos/${f}`)
const absBeta = (s) => s.replace(/(["'`(])\/(assets|data|js|css|vendor|dot\/(?:js|css|assets))\//g, '$1/beta/$2/');

// 1. the β files under /beta/
fs.rmSync(BETA, { recursive: true, force: true }); fs.mkdirSync(path.join(BETA, 'dot'), { recursive: true });
for (const d of ['css', 'js', 'assets', 'vendor', 'data']) fs.renameSync(path.join(PUB, d), path.join(BETA, d));
for (const d of ['css', 'js', 'assets']) if (fs.existsSync(path.join(PUB, 'dot', d))) fs.renameSync(path.join(PUB, 'dot', d), path.join(BETA, 'dot', d));
fs.renameSync(path.join(PUB, 'dot', 'photos.json'), path.join(BETA, 'dot', 'photos.json'));
for (const f of walk(path.join(BETA, 'dot'))) if (/\.(m?js|css)$/.test(f)) fs.writeFileSync(f, absBeta(fs.readFileSync(f, 'utf8')));
// the normal page
const game = JSON.parse(fs.readFileSync(path.join(PUB, 'game.json'), 'utf8')), text = JSON.stringify(toBeta(game), null, 2) + '\n';
fs.writeFileSync(path.join(BETA, 'game.json'), text); fs.writeFileSync(path.join(PUB, 'game.json'), text);
let html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
if (!/<meta charset="utf-8">/i.test(html)) stop('index.html: no <meta charset> to put <base> after');
html = html.replace(/<meta charset="utf-8">/i, '<meta charset="utf-8">\n<base href="/beta/">');
if (!html.includes('rel="icon"')) html = html.replace('</title>', '</title>\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
fs.writeFileSync(path.join(PUB, 'index.html'), html);
// the /dot page
const dg = JSON.parse(fs.readFileSync(path.join(PUB, 'dot', 'game.json'), 'utf8'));
fs.writeFileSync(path.join(PUB, 'dot', 'game.json'), JSON.stringify(toBeta(dg), null, 2) + '\n');
fs.writeFileSync(path.join(PUB, 'dot', 'index.html'), absBeta(fs.readFileSync(path.join(PUB, 'dot', 'index.html'), 'utf8')).replace('<base href="/">', '<base href="/beta/">'));
fs.rmSync(path.join(PUB, 'dot-fps'), { recursive: true, force: true });

// 2. the 2.6.1 files at their own addresses: a build of the frozen commit, checked file by file
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kushi-frozen-')), tar = path.join(tmp, 'f.tar');
try { execFileSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', '-o', tar, commit], { cwd: ROOT }); } catch (e) { stop(`commit ${commit} is not in this clone (git fetch --unshallow?): ${e.message}`); }
execFileSync('tar', ['-xf', 'f.tar'], { cwd: tmp });
execFileSync(process.execPath, ['tools/build-site.js'], { cwd: tmp, stdio: 'ignore' });
execFileSync(process.execPath, ['tools/build-dot.mjs'], { cwd: tmp, stdio: 'ignore' });
let bad = 0;
for (const [f, sha] of Object.entries(files)) {
  const src = path.join(tmp, 'public', f); if (!fs.existsSync(src)) { console.error('  missing', f); bad++; continue; }
  const b = fs.readFileSync(src); if (crypto.createHash('sha256').update(b).digest('hex') !== sha) { console.error('  differs', f); bad++; continue; }
  const dst = path.join(PUB, f); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, b);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (bad) stop(`${bad} of the frozen ${version} files are not what /dot-fps was cleared with`);
console.log(`built public/beta/ (${game.version}) and the frozen ${version} files of /dot-fps (${Object.keys(files).length}, hashes checked)`);
