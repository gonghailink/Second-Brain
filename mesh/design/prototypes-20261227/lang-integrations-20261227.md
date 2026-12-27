# 语言集成模块补齐（S1 · liudi-lang-integrations-s1-1227）

判定：**五语言 integrations 模块补齐实测过，本地准备明标；未改本体、真数未翻。** es/de/fr/ja/ko 各 101 条、共 505 条，校验闸全过。sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:35:09、taken 13:35:10 北京时间，延迟 25.55 秒，latency_unknown=false，开工行 13:35:11 两行齐；不自销账。

## 实测

- integrations 整模块 101 键，五语种本体各缺 101/101（en 叶子 1,124，五语种各 320 叶子、各总缺 804 键），en 原文为准、zh/it 全量表对照语义，五语种逐条翻译，占位符（{n}/{noun}/{name}/{when}/{error}/{layer}）与 HTML 标签/链接原样保留。
- 实物：`scripts/lang_integrations_fill.json` 49,302B，sha256 `8e48cbb3…fc4`，含五语种 505 条译文与校验结果。
- 校验：`validate_fill` 五语种逐一 ok=true、problems=[]（完整 101/101、非空、无多余键、无覆盖已有、占位符逐键相等）；与英文相同每语种 5 条（邮箱/URL/三条日历占位 URL 本体即原文，4.95% 低于 5% 闸）。
- `lang_fill_code.py --selftest` 4/4 exit 0。
- 本体未改：`sb434/public/js/i18n.js` 338,615B，sha256 `e58ad9e9…cee0`，补齐前后逐字节不变；五语种本体仍各缺 804 键。

## 缺口谁动

- 唯一操作人把 integrations 五语种 505 条合入 i18n.js 后重跑亲数，验收五语种各缺 703（memories 535 条译文包亦在盘未合入，同批合入则各缺 596）；其余模块同法分包（board 99 次之）；指挥官裁 pt/nl/sv/pl 是否同补；掌舵人不用动手。

边界：只读亲数+本地译文包+落件，未改本体 i18n.js、未部署、未收费、未推仓、未发信、未碰生产/D1/凭证、未删件。
