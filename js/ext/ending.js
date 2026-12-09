// 2.5.0 (play test 2026-11-23 #7 「最後は紙芝居風に各場面と言葉を見せてください。ここも喋るようにしてほしいです」): the ending is a kamishibai -
// the story card by card (data/endings.json "pages": a picture, its words, the narrator's voice), turned by the player; then the ending
// card (kicker, title, the endings found, the buttons). The same as the kit core's own ending with "pages" (kit 1.38.0 js/kamishibai.js).
// 2.7.0 (director panel 体験 #3: 「別の結末を見るのに、最初から四十分歩き直す」): the game as it stood when the hatch was sealed (the comb in hand,
// nothing decided) is kept, and the ending card can go back there; one line each points at what the endings not yet seen need
// (the same as 水無瀬病院 1.9.0 js/ext/ending.js).
import { showKamishibai } from '../kit/kamishibai.js';
import { showEndingScene } from '../kit/ending-scene.js';
import { Store } from '../kit/store.js';

const HINT = { E1: '櫛を、ハルさんに。', E2: '返したあと、帳場の札はそのままに。', E3: 'ハルさんの手紙は、三通ある。' };
const MARKS = [['decide', '櫛を持ち帰った所から']];

export function installEnding(ext, G) {
  let ctx = null;
  const key = (id) => `${ctx.manifest.id}.mark.${id}.v1`;
  ext.on('game:ready', (c) => { ctx = c; });
  /** keep the game as it stands now */
  G.mark = (id) => { if (!ctx || ctx.testMode) return; const s = ctx.snapshot && ctx.snapshot(); if (s) Store.write(key(id), s); };
  const back = (id) => { const s = Store.read(key(id)); if (!s) return; ctx.store.save(s); location.reload(); };
  ext.registerScreen('ending', { open: (c, e) => {
    const all = c.data.endings, found = c.foundEndings ? c.foundEndings() : [], left = all.filter((x) => !found.includes(x.id) && x.id !== e.id).map((x) => HINT[x.id]).filter(Boolean);
    const buttons = MARKS.filter(([id]) => Store.read(key(id))).map(([id, label]) => ({ label, fn: () => back(id) }));
    const card = () => showEndingScene(c, { photo: e.photo, kicker: e.kicker, title: e.title, text: e.pages ? '' : e.text, roll: e.pages ? [] : e.roll, endings: { all, current: e.id },
      stats: left.length ? `まだ見ていない結末の手がかり：${left.join('　')}` : 'すべての結末を見た。',
      buttons: [...buttons, { label: '最初から', primary: !buttons.length, fn: () => location.reload() }] });
    if (Array.isArray(e.pages) && e.pages.length) showKamishibai(c, { pages: e.pages, label: (c.manifest && c.manifest.title) || '' }).then(card); else card();
  } });
}
