# 驾驶舱命名空间合入准备（2026-12-27）

判定：cockpit 命名空间合入副本实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:56:49、taken 13:56:50 北京时间，延迟 28.51 秒，latency_unknown=false，ledger_start 13:56:51 两行齐；交付行未投不冒充。
- 命名空间包 `scripts/jarvis_cockpit_namespace.json` 18,445B sha256 `58932ac9…`：十二语言各 cockpit 38 键、共 456 条；适配器 `jarvis_i18n_adapter_code.py --selftest` 12/12 exit 0。
- 合入脚本 `scripts/cockpit_namespace_merge.py` 1,527B sha256 `d54f4ac3…`：把 456 条扁平化为 `cockpit.*` 路径，以 `I18N_COCKPIT` 注入 `I18N_CATALOGS` 之前，只补缺失键不覆盖已有（`===undefined` 才写），十二目录全映射含 en/zh/it。
- 副本 `/tmp/cockpit-namespace/i18n.js` 854,424B sha256 `f9cce8e0…`（本体 833,498B sha256 `af793bdb…` 未动，git 干净）；`node --check` 语法过。
- Node 实载副本亲数：en 叶子 1,124→1,162（cockpit 38）；zh/ja/ko/de/fr/es/pt/nl/sv/pl 各 1,163、it 1,162；十二语言 cockpit 各 38、缺 en 键 0、空译文 0、占位符不一致 0。
- 贾维斯 verify.py 复跑 93/93、5/5 verdict=过，deployed=False charged=False。

缺口谁动：唯一操作人跑合入脚本入本体 `public/js/i18n.js`→贾维斯同源引 `/js/i18n.js`、applyLang 改走 setLocale 单真相、删自带小词典→十二语言总设置按钮切换截图回读才销账；掌舵人不用动手。语言按钮点开切换形态照掌舵人 13:56 定版另线施工。

边界：只合入准备+副本实测+落件，未改本体/贾维斯，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
