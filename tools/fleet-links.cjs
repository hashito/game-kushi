// 運営サイト: the links between the sites of the fleet, on the first screen of a game (web-fleet#1027).
// A game fills the whole screen, so there is no page footer. The links are written into index.html in a <dialog>; a small script puts its button
// 「運営サイト」 into the share row of the title (next to 他のゲームを遊ぶ) when that row is there, so nothing of it is on screen during play.
// The list is <game>/fleet-sites.json, a copy of web-fleet's ledger: web-fleet `fleet:games-footer` writes it, do not edit it in a game.
//
//   fleetLinks(html, { sites, selfUrl, into })  -> html with the block before </body>
//     into: CSS selector of the element the button is put into, as its last child (site.json "fleetLinks": { "into": "..." }); default: the title's share row
const fs = require('fs');
const path = require('path');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const norm = (u) => String(u).replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase();
const DEFAULT_INTO = '.gf-sharebar[data-place="title"]';

const CSS = [
  ':where(#gf-fleet-open){border:1px solid currentColor;border-radius:8px;background:none;color:inherit}',   // no weight: the share row's or the game's own button style wins
  '#gf-fleet-open{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;padding:0 12px;font:inherit;font-size:14px;cursor:pointer;pointer-events:auto;touch-action:manipulation}',
  '#gf-fleet{box-sizing:border-box;width:min(720px,calc(100vw - 24px));max-width:none;max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);margin:auto;padding:0 16px 16px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;border:1px solid #555;border-radius:10px;background:#16181c;color:#eee;font:14px/1.5 system-ui,sans-serif;text-align:left;user-select:none}',
  '#gf-fleet::backdrop{background:rgba(0,0,0,.6)}',
  '#gf-fleet>p{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;margin:0;padding:10px 0;background:#16181c;font-size:16px;font-weight:700}',
  '#gf-fleet>p>button{min-width:72px;min-height:44px;border:1px solid #777;border-radius:8px;background:#2a2d33;color:#fff;font:inherit;font-size:14px;cursor:pointer}',
  '#gf-fleet>nav>a{display:flex;align-items:center;min-height:44px;color:#cfe0ff;text-decoration:underline;text-underline-offset:3px}',
  '@media (min-width:640px){#gf-fleet>nav{columns:2;column-gap:24px}#gf-fleet>nav>a{break-inside:avoid}}',
].join('');

// runs in the page: wait for the title, put the button there once. A press on the button or in the list must not reach the game under it.
function client(into) {
  const d = document.getElementById('gf-fleet');
  if (!d || !d.showModal) return;
  const b = document.createElement('button');
  b.id = 'gf-fleet-open';
  b.type = 'button';
  b.className = 'gf-sb-btn';
  b.textContent = '運営サイト';
  b.onclick = () => d.showModal();
  d.querySelector('button').onclick = () => d.close();
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  for (const el of [b, d]) for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'keyup', 'wheel']) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  const put = () => {
    const el = document.querySelector(into);
    if (el) el.append(b);
    return !!el;
  };
  if (put()) return;
  const mo = new MutationObserver(() => { if (put()) mo.disconnect(); });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

function fleetLinks(html, { sites, selfUrl, into = DEFAULT_INTO }) {
  const links = sites
    .filter((s) => s && s.enabled !== false && norm(s.url) !== norm(selfUrl))
    .map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`)
    .join('');
  const block = `<style>${CSS}</style>\n<dialog id="gf-fleet" aria-label="運営サイト"><p>運営サイト<button type="button">閉じる</button></p><nav>${links}</nav></dialog>\n<script>(${client.toString()})(${JSON.stringify(into)})</script>\n`;
  const at = html.lastIndexOf('</body>');
  if (at < 0) throw new Error('fleet-links: no </body> in index.html');
  return html.slice(0, at) + block + html.slice(at);
}

// for a build script: the game's own ledger copy, or the html as it is when the game has none
function withFleetLinks(html, root, site) {
  const f = path.join(root, 'fleet-sites.json');
  if (!fs.existsSync(f)) return html;
  const { sites } = JSON.parse(fs.readFileSync(f, 'utf8'));
  return fleetLinks(html, { sites, selfUrl: `https://${site.domain}/`, ...(site.fleetLinks || {}) });
}

module.exports = { fleetLinks, withFleetLinks, DEFAULT_INTO };
