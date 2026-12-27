# 驾驶舱 cockpit 词条全量翻译一批（2026-12-27）

判定：十语种 cockpit 剩余英文兜底 34 键全量翻译实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 开关账
- begin ack 2026-12-27 14:00:55、taken 14:00:56 北京时间，延迟 22.81 秒，latency_unknown=false，ledger_start 14:00:57 两行齐；交付行未投不冒充。

## 现状亲数（仓头 6063c1b9）
- 本体 `public/js/i18n.js` 854,424B，sha256 `f9cce8e0…77bdf`，施工前后哈希不变。
- cockpit 命名空间 en 38 键、zh 38 键全译；ja/ko/de/fr/es/it/pt/nl/sv/pl 各 38 键中只有 4 键真译（store/send/settings/membership），其余 34 键与英文逐字相同，即下拉能选、界面大半仍英文。
- 本批一次补齐十语种各 34 键：ask/close/glass/light/rotation/search/unlock/reminder/chargingOff/brainReply/noStar/voice/meeting/development/neighbours/preview/clear/groups/office/devGroup/pin/unpin/help/exportChat/charts/motherCharts/userCharts/byoKey/keyHint/keySaved/keyCleared/save/clearKey/adminNote，共 340 条逐条翻译，占位符无、品牌词 Claude/OpenAI 原样保留。

## 实物与校验
- 译文包 `scripts/lang_cockpit_full_fill.json` 19,351B，sha256 `743c844a…8717f5`，格式同既有 lang_*_fill.json（module/keys/langs/total_strings/fill，键为 `cockpit.*` 全路径）。
- `validate_fill` 十语种逐一 ok=true、problems=[]（完整 34/34、非空、无多余键、无覆盖已有 4 键、与英文相同率 0）；`lang_fill_code.py --selftest` 4/4 exit 0。
- 模拟合入亲数：十语种 cockpit 各 38 键、缺 0；与英文逐字相同 de/fr/sv 各 1 条为 rotation 同源词（Rotation 本就是该语种词），其余七语种 0。合入后十二语种 cockpit 38 键全真译。

## 缺口谁动
- 唯一操作人把译文包合入本体 i18n.js（I18N_FILLS 同法或命名空间直合）后重跑亲数：十语种 identical_en 只剩 de/fr/sv 各 1 同源词；再逐一切换语言截图回读才销账。
- 贾维斯 index.html 仍有硬编码中英混排面（常驻 section/顶栏等 149 处可见文本），不在本批 cockpit 38 键内，另批抽键翻译；掌舵人不用动手。

边界：只亲数+译文包+落件，未改本体/贾维斯，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
