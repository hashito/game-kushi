# 完成版（/dot-fps）の凍結

一人称ドット版 `/dot-fps` は完成版（Game-fleet `portal/data/stable.json`、2.6.0）。普通版 `/` と見下ろし `/dot` だけを直すために、
`/dot-fps` が読めるファイルを全部、2.6.1（`ace0f13`）で配っていたのと同じ住所・同じ中身で配る。

- `manifest.json`：`/dot-fps` が読めるファイル 656 個の住所と sha256（2026-12-09 に本番と全部一致を確かめた）。
- `npm run build` の最後の `tools/build-frozen.mjs` が、
  - 今の `/` と `/dot` の物（js・css・data・assets・vendor・ドットの層）を `/beta/` の下へ移す（`/` は `<base href="/beta/">`、
    `/dot` は `/beta/…` の絶対の住所）、
  - `ace0f13` を組み直して、manifest の 656 個をハッシュを確かめて元の住所に置く。一つでも違えばビルドを止める。
- 確かめ方：`npm run check:frozen`（手元の public/）、`node tools/check-frozen.mjs https://kushi.autoarticles.net`（本番）。
- `/` と `/dot` が `/beta/` の外を読まないこと：`node tools/probe.mjs --public --path dot/ --qa --steps tools/play/res-origin.mjs`。
- セーブの置き場は別（`/` kushi、`/dot` kushi-dot、`/dot-fps` kushi-dot-fps）。
- 作者が `/dot-fps` の変更を許した時は、この仕組みを外す。
