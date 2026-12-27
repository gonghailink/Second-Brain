# 贾维斯同源引 i18n 删小词典补丁副本（2026-12-27）

判定：补丁副本实测过，verify 93/93、5/5 verdict=过；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:58:53、taken 13:58:54 北京时间，延迟 24.73 秒，latency_unknown=false，ledger_start 13:58:56 两行齐；交付行未投不冒充。
- 现状亲核（仓头 d467603a）：本体 public/js/i18n.js 已含 I18N_COCKPIT 命名空间并合入十二语言目录；贾维斯 app.js 83,171B 仍自带 en/zh 小词典 + LANG_LABEL 四词补丁，其余语言英文兜底。
- 补丁 scripts/jarvis_source.patch 25,344B sha256 c3cad5eb…21a7，改三件：
  - index.html 19,570→19,605B：app.js 前同源引 `<script src="/js/i18n.js"></script>`，单真相。
  - app.js 83,171→80,088B sha256 4ad471a7…cc62：删小词典与 LANG_LABEL；新增 cockpitT(key) 走本体 t('cockpit.'+key)，cockpitDict 代理供 applyLang；applyLang 同步 initI18n(state.lang) 不重载；setLanguage12/7 先 initI18n(lang) 再取 store，修 store 跟当前语言不跟目标语言；导出 cockpitT/COCKPIT_LANGS 替 I18N。
  - test_cockpit.py：node 先 vm 载本体 i18n.js 再 require app.js（同源顺序）；byo 措辞检查改查 i18n_js。
- 实测：副本 verify.py 93/93、5/5 过；十二语言 applyLang store/settings/send 逐语真换（nl Winkel/Instellingen/Verzenden、ja ストア/設定/送信等）；setLanguage12('nl').store=Winkel、setLanguage7('ja').store=ストア、未知 xx 拒收；小词典标志句已删。
- 干净副本 git apply 补丁后三件与补丁副本逐字节 cmp 一致、verify 复跑 93/93。
- 本体四件 sha256 复核全 OK 未动（app 789e5533…、index ea108a4e…、test a2bfeed1…、i18n f9cce8e0…）。

缺口谁动：唯一操作人套补丁入本体→重拍截图（语言按钮点开十二语言）→evidence 重生→主席验收；贾维斯 cockpit 词条其余语言仍部分英文兜底，全量翻译另线；掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
