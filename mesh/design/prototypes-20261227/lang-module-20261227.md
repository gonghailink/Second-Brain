# 语言模块补齐（S3 · liudi-lang-module-s3-1227）

判定：**五语言一模块（coach）补齐实测过，本地准备明标；未改本体、真数未翻。** es/de/fr/ja/ko 各 8 条、共 40 条，校验闸全过。sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:30:25、taken 13:30:27 北京时间，延迟 19.37 秒，latency_unknown=false，开工行 13:30:29 两行齐；不自销账。

## 实测

- 选最小整模块 coach（8 键：dismiss/dismissAria/sharedTitle/sharedBody/autoTitle/autoBody/lockTitle/lockBody），en 原文为准、zh/it 全量表对照语义，五语种逐条翻译。
- 实物：`scripts/lang_module_coach_fill.json` 5,149B，sha256 `da25d26b…87a`，含五语种 40 条译文与校验结果。
- 校验：`validate_fill` 五语种逐一 ok=true、problems=[]（完整 8/8、非空、无多余键、无覆盖已有、与英文相同率 0）；本模块无占位符键。
- `lang_fill_code.py --selftest` 4/4 exit 0。
- 本体未改：`sb434/public/js/i18n.js` 321,935B，sha256 `e811a57b…fe9`，与补齐前同版零漂移；五语种本体仍各缺 849 键。

## 缺口谁动

- 唯一操作人把 coach 五语种 40 条合入 i18n.js 后重跑亲数，验收五语种各缺 841；其余 20 模块同法分包（memories 107 先行）；指挥官裁 pt/nl/sv/pl 是否同补；掌舵人不用动手。

边界：只读亲数+本地译文包+落件，未改本体 i18n.js、未部署、未收费、未推仓、未发信、未碰生产/D1/凭证、未删件。
