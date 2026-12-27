# 语言按钮（掌舵人定：一个按钮点开切换各种语言）2026-12-27

判定：贾维斯+本体总设置语言按钮补丁副本实测过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 开关账
- begin ack 2026-12-27 13:56:51 北京时间、taken 13:56:52，延迟 19.25 秒，ledger_start 13:56:53 两行齐；交付行未投不冒充。

## 设计（照掌舵人定版）
- 语言不再是下拉框：一个按钮「🌐 当前语言」，点开弹出十二语言菜单（en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl 原生名），点一种即切换并自动收起，按钮文字同步当前语言。
- 无障碍：按钮 aria-haspopup=menu、aria-expanded 随开合、aria-controls 指菜单；菜单 role=menu，选项 role=menuitemradio + aria-checked 标当前语言。

## 贾维斯副本（/tmp/lang-button/jarvis）
- 总设置 settingsBox 内 `<select id="lang">` 换成 `<button id="langBtn">🌐 English</button>` + `<div id="langMenu" hidden>` 十二按钮 data-lang。
- app.js：applyLang 同步按钮文字与 aria-checked；langBtn 点击开合菜单，菜单按钮点击 applyLang+persist 后收起；旧 onchange 接线删除，无 getElementById('lang') 残留。
- 副本 index.html 19,570B sha256 `ea108a4e…`、app.js 83,171B sha256 `789e5533…`；verify.py 93/93、5/5 verdict=过；node --check 过；node 实跑 applyLang('ja')、setLanguage12('nl') 过。
- 亲数：data-lang 按钮 12、语言 select 0、id 118 唯一重复 0。

## 本体总设置副本（/tmp/lang-button/body-index.html）
- `setting-ui-language` 下拉换成同 id 按钮「🌐 English」，点开 `setting-ui-language-menu` 十二按钮，各 onclick setLocale(码)（服务端记忆/本地缓存走既有 setLocale 不变）。
- 附小脚本按 localStorage `sb-locale` 同步按钮文字与 aria-checked，换语言 reload 后按钮显当前语言。
- 副本 144,382B sha256 `1b0b20c7…`；亲数 data-lang 12、语言 select 0、id 676 唯一重复 0。

## 补丁与本体未改
- 补丁 `scripts/lang_button.patch` 14,499B sha256 `2cb4cdaa…df463`（贾维斯 index/app + 本体 index 三文件 diff）。
- 本体哈希前后一致：贾维斯 index `c51b9232…`、app `504e9393…`、本体 index `49230dd1…`，未改本体。

## 缺口谁动
- 唯一操作人套补丁入本体（贾维斯+本体）→开总设置点语言按钮截图回读十二语言切换→evidence 重生，主席验收才销账。
- 贾维斯全量词条接本体 i18n、用户级语言存储另线；掌舵人不用动手。

边界：只副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
