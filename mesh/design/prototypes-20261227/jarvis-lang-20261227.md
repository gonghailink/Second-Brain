# 贾维斯十二语言下拉补丁副本（2026-12-27）

判定：补丁副本实测过，本体未改、真数未翻，sellable=0、charging=false，未部署。

- 开关账 begin ack 2026-12-27 13:51:53、taken 13:51:55 北京时间，延迟 24.25 秒，latency_unknown=false，ledger_start 13:51:58 两行齐；交付行未投不冒充。
- 本体亲核：顶栏只有 `<button id="lang">EN / 中文</button>` 二选一切换，index.html 18,069B、app.js 81,717B，哈希验收前后不变（index `e98c4219…be58`、app `19d16d37…aa29`）。
- 补丁副本 `/tmp/jarvis-lang`：按钮换 `<select id="lang" aria-label="Language">` 十二选项 en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl 原生名，默认 en；onchange 走 applyLang+persist，applyLang 同步下拉值与 documentElement.lang（zh→zh-CN，其余原码）。
- app.js 加 `LANGS12` 与 `setLanguage12`（未知语言拒收），`LANGS7/setLanguage7` 原样保留兼容旧测；it/pt/nl/sv/pl 各补 store/settings/send/membership 四词，其余词条英文兜底——贾维斯面非全量翻译，明标不冒充十二语言全齐（全量词条在本体 i18n.js）。
- 副本亲跑 verify.py 93/93、5/5 verdict=过，deployed=False charged=False；node 实测 LANGS12=12、setLanguage12('nl').store=Winkel、未知码拒、setLanguage7('ko') 仍过。初版把 LANGS7 改 12 致 node_logic 92/93，改回兼容后 93/93。
- 副本 index.html 18,512B（+443B）sha256 `01e0d696…b17f`，app.js 82,511B（+794B）sha256 `504e9393…66ba`；补丁 `/tmp/jarvis-lang.patch` 10,162B sha256 `157910a3…9123`。

缺口谁动：唯一操作人套补丁入本体→重拍截图→evidence 重生，主席验收才销账；贾维斯全量词条接本体 i18n 另线；掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
