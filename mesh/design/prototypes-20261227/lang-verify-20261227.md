# 语言全验（2026-12-27 S1）

判定：五语言 849 键全补验收过，本体已合入版亲数缺 0；pt/nl/sv/pl 仍各缺 849 待裁。sellable=0、charging=false。

## 亲数（本体 sb434/public/js/i18n.js）
- 本体 619,119B，sha256 `936b2cab…a0754`；`node --check` 语法过。
- en 叶子 1,124。
- es/de/fr/ja/ko：各叶子 1,125，缺 en 键 0，多余 1（`auth.brand`，zh/pt 同有，为既有品牌键非译文包引入），空译文 0，占位符不一致 0。
- 与英文相同：es 18、de 22、fr 22、ja 9、ko 9（占 1,124 的 0.8%–2.0%，低于 5% 闸；多为邮箱/URL/纯占位符/品牌词）。
- 对照 zh 缺 0、it 缺 0；pt/nl/sv/pl 各叶子 276、各缺 849，占位符坏 0、空 0。

## 译文包对账
- 13 包合计每语种 849 键：coach 8 + stale 12 + notifications/installGuide 24 + memories 107 + integrations 101 + board 99 + team 78 + projects 73 + ledger/aiChanges 83 + bulk/patterns 40 + upkeep 52 + history/activity/due 91 + validity/brief/standing/loops 81 = 849。
- 五语种共 4,245 条；`lang_fill_code.py --selftest` 4/4 exit 0。

## 缺口谁动
- pt/nl/sv/pl 是否同补待指挥官/主席裁，裁后同法分包；界面抽查（总设置七语言下拉、服务端记忆）未在本线验。
- 掌舵人不用动手。

边界：只读亲数+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。不自销账，待主席验收。
