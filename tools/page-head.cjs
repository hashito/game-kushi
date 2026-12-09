// The head of a published page, put right at build time (tools/build-site.js; kaidan and keisatsu call it from their own builders).
//
//   metaDescription(site)            -> text for <meta name="description"> / og: / twitter: (site.json "metaDescription", else "description"; at most 160 characters,
//                                       cut at the end of a sentence, so a search result never shows half a sentence)
//   withPageHead(html, { out, dir }) -> html with one description and one theme-color, the import map in front of every module preload,
//                                       a <link rel="modulepreload"> for every module the page loads anyway, and the icons that exist in <out>
//   copyIcons(root, out)             -> assets/favicon.ico and assets/apple-touch-icon.png (tools/make-icons.mjs) to the root of the site
//   llmsTxt(site, url)               -> the text of /llms.txt: what the game is, for AI assistants
//
// Why the order matters: an import map that comes after a module preload was refused by the rules of before 2025 (browsers without support for
// several import maps). `import "three"` then fails and the game stays on 「読み込み中」. Not tried in such a browser: the safe order costs nothing.
// Why the preloads: a 3D game is about 130 small modules. Without the list the browser finds them one level at a time (index -> main.js -> game-core.js -> ...),
// a round trip for each level.
const fs = require('fs');
const path = require('path');

const MAX = 160;
const len = (s) => [...s].length;
function metaDescription(site) {
  const text = String(site.metaDescription || site.description || '').trim();
  if (len(text) <= MAX) return text;
  let out = '';
  for (const s of text.match(/[^。]+。?/g) || []) {
    if (len(out + s) > MAX) break;
    out += s;
  }
  return len(out) >= 50 ? out : [...text].slice(0, MAX - 1).join('') + '…';
}

// the static imports of a module (not import(...), not the ones in comments)
function importsOf(code) {
  const src = code.replace(/^\s*\/\/.*$/gm, '').replace(/^\s*\/\*[\s\S]*?\*\//gm, '');   // comments on their own lines only: "js/*.json" in a remark must not open one
  const out = [];
  const re = /(?:^|[;}])\s*(?:import|export)\b\s*(?:(?:[\w$]+\s*,?\s*)?(?:\{[^}]*\}|\*(?:\s*as\s+[\w$]+)?)?\s*from\s*)?(['"])([^'"\n]+)\1/gm;
  for (let m; (m = re.exec(src)); ) out.push(m[2]);
  return out;
}

// every file the entry modules load, as paths under <out>. An import that is not a file of the site is left out.
// late: files whose import('./x.js') calls count too
function moduleGraph(out, entries, imports = {}, dir = '', late = []) {
  const prefixes = Object.keys(imports).sort((a, b) => b.length - a.length);
  const seen = new Set();
  const toRel = (from, spec) => {
    let s = spec.split(/[?#]/)[0];
    const k = prefixes.find((p) => s === p || (p.endsWith('/') && s.startsWith(p)));
    let base = path.posix.dirname(from);
    if (k) { s = imports[k] + s.slice(k.length); base = dir || '.'; } else if (!/^\.{0,2}\//.test(s)) return null;
    if (/^[a-z]+:/i.test(s)) return null;
    return s.startsWith('/') ? s.slice(1) : path.posix.normalize(path.posix.join(base, s));
  };
  const queue = [...entries];
  while (queue.length) {
    const rel = queue.shift();
    const f = rel && path.join(out, rel);
    if (!rel || rel.startsWith('..') || seen.has(rel) || !fs.existsSync(f) || !/\.m?js$/.test(rel)) continue;
    seen.add(rel);
    const code = fs.readFileSync(f, 'utf8');
    for (const spec of importsOf(code)) queue.push(toRel(rel, spec));
    if (late.includes(rel)) for (const m of code.matchAll(/\bimport\(\s*(['"])([^'"\n]+)\1\s*\)/g)) queue.push(toRel(rel, m[2]));
  }
  return [...seen];
}

// dir: the folder of the page under <out> ("" for the home page, "s/01" for /s/01/)
function withPageHead(html, { out, dir = '' }) {
  const end = html.search(/<\/head>/i);
  if (end < 0) throw new Error('page-head: no </head>');
  let head = html.slice(0, end);
  const body = html.slice(end);
  // the builder's own tags come right after <title>: its description is the one that counts, the colour written in the page wins over the builder's black
  const keepOne = (re, pick) => {
    const all = [...head.matchAll(re)];
    if (all.length < 2) return;
    const at = head.search(/<link\s+rel="canonical"/i);
    const dist = (m) => Math.abs(m.index - at);
    const kept = all.reduce((a, b) => ((pick === 'builder' ? dist(b) < dist(a) : dist(b) > dist(a)) ? b : a));
    for (const m of all.filter((x) => x !== kept).reverse()) head = head.slice(0, m.index) + head.slice(m.index + m[0].length);
  };
  keepOne(/<meta\s+name="description"[^>]*>\r?\n?/gi, 'builder');
  keepOne(/<meta\s+name="theme-color"[^>]*>\r?\n?/gi, 'page');

  // modules
  const entries = [...html.matchAll(/<script\b(?=[^>]*\btype="module")[^>]*\bsrc="([^"]+)"/gi)].map((m) => m[1]);
  const mapTag = (head.match(/<script\s+type="importmap">[\s\S]*?<\/script>\n?/i) || [])[0];
  const imports = mapTag ? JSON.parse(mapTag.replace(/<\/?script[^>]*>/gi, '')).imports || {} : {};
  const local = entries.filter((e) => !/^[a-z]+:|^\/\//i.test(e));
  if (local.length) {
    const rel = (e) => { const s = e.split(/[?#]/)[0]; return s.startsWith('/') ? s.slice(1) : path.posix.normalize(path.posix.join(dir || '.', s)); };
    const query = new Map(local.map((e) => [rel(e), e])); // the entry keeps its own spelling (?v=...)
    const up = local[0].startsWith('/') ? '/' : '';
    const here = (r) => (up ? `/${r}` : path.posix.relative(dir || '.', r) || r);
    // the standard 3D game: game-core always loads the modules that game.json names in "ext" (js/kit/game-core.js loadGame), and those load the game's own
    // modules with import() once the data tables are filled. A preload only fetches a module, it does not run it, so that order stays.
    const manifest = path.join(out, dir, 'game.json');
    const ext = fs.existsSync(manifest) ? (JSON.parse(fs.readFileSync(manifest, 'utf8')).ext || []).filter((f) => typeof f === 'string').map(rel) : [];
    const list = moduleGraph(out, [...local.map(rel), ...ext], imports, dir, ext);
    const links = list.map((r) => `<link rel="modulepreload" href="${query.get(r) || here(r)}">`).join('\n');
    head = head.replace(/<link\s+rel="modulepreload"[^>]*>\r?\n?/gi, '');
    if (mapTag) head = head.replace(mapTag, () => `${mapTag.trimEnd()}\n${links}\n`);
    else head = `${head.trimEnd()}\n${links}\n`;
  }

  // icons
  const icons = [];
  if (fs.existsSync(path.join(out, 'favicon.ico')) && !/href="[^"]*favicon\.ico"/.test(head)) icons.push('<link rel="icon" href="/favicon.ico" sizes="48x48">');
  if (fs.existsSync(path.join(out, 'apple-touch-icon.png')) && !/rel="apple-touch-icon"/.test(head)) icons.push('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
  if (icons.length) {
    const svg = head.search(/<link\s+rel="icon"/i);
    head = svg >= 0 ? `${head.slice(0, svg)}${icons.join('\n')}\n${head.slice(svg)}` : `${head.trimEnd()}\n${icons.join('\n')}\n`;
  }
  return head + body;
}

function copyIcons(root, out) {
  for (const f of ['favicon.ico', 'apple-touch-icon.png']) if (fs.existsSync(path.join(root, 'assets', f))) fs.copyFileSync(path.join(root, 'assets', f), path.join(out, f));
}

function llmsTxt(site, url) {
  const g = Array.isArray(site.genre) && site.genre.length ? `- ジャンル: ${site.genre.join('、')}\n` : '';
  return `# ${site.name}\n\n> ${site.description}\n\n${g}- 料金: 無料（登録・インストール不要、ブラウザで遊べます）\n- 言語: 日本語\n- 制作: ${site.author}（${site.authorUrl}）\n\n## リンク\n\n- [${site.name}を遊ぶ](${url})\n- [GAME FLEET（同じ作者の無料ブラウザゲーム一覧）](https://games.autoarticles.net/)\n`;
}

module.exports = { metaDescription, importsOf, moduleGraph, withPageHead, copyIcons, llmsTxt };
