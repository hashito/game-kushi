# 完成版（/dot-fps）の凍結ファイル

一人称ドット版 `/dot-fps` は完成版（Game-fleet `portal/data/stable.json`、2.6.0）。普通版 `/` と見下ろし `/dot` だけを直す時に、`/dot-fps` が読む共有ファイルを 2.6.0 のまま配るための置き場。

- `npm run build` の最後（`tools/build-dot.mjs` の 6）に、ここのファイルを元の住所（例 `/js/kit/game-core.js`）で配る。
- 直した版は `/beta/…` に置き、`/` と `/dot` のページだけが import map でそちらを読む。
- 共有ファイル（js・data）を新しく変える時は、変える前の 2.6.0 のファイルをここへ足す。作者が `/dot-fps` の変更を許した時は、そのファイルをここから消す。
