# 语言合入副本验收（S2 · liudi-lang-merge-s2-1227）

判定：**220 条合入副本验收过，本地准备明标；未改本体、真数未翻。** coach 40 + stale 60 + notifications/installGuide 120，五语种各 44 键。sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:33:38、taken 13:33:39 北京时间，延迟 20.39 秒，latency_unknown=false，开工行 13:33:40 两行齐；不自销账。

## 副本验收实测

- 合入副本 `/tmp/lang-merge/i18n.js` 338,615B，sha256 `e58ad9e9…cee0`；`node --check` 语法过。合入法：解析目录表、220 条按点分键嵌套写入五语种、五语种目录行 JSON 重写，覆盖已有键直接报错拦截（实测覆盖 0）。
- 五语种 es/de/fr/ja/ko 逐一：叶子 276→320，缺 en 键 849→805，合入 44/44 在副本对版，覆盖原有 0，占位符不一致 0，空译文 0；与英文相同 es/de/ja/ko 各 0、fr 1 条（专名类，相同率 1/44=2.3% 低于 5% 闸）。
- `lang_fill_code.py --selftest` 4/4 exit 0。
- 本体未改：`sb434/public/js/i18n.js` 321,935B，sha256 `e811a57b…fe9`，与合入前同版零漂移；本体五语种仍各缺 849 键。

## 缺口谁动

- 唯一操作人把副本五语种目录合入本体 i18n.js（或照副本同法重跑）后重跑亲数，验收五语种各缺 805、语法过、界面切五语种抽查 coach/stale/notifications/installGuide 无英文混排；其余 17 模块同法分包；指挥官裁 pt/nl/sv/pl 是否同补；掌舵人不用动手。

边界：只合入 /tmp 副本验收+落件，未改本体 i18n.js、未部署、未收费、未推仓、未发信、未碰生产/D1/凭证、未删件。
