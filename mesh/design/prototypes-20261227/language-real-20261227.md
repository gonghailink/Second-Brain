# 语言真活（S1 · liudi-language-real-s1-1227）

判定：**首批七种 en/es/de/fr/ja/ko/zh 名义齐，本体与 Jarvis 均未真闭合；真数未翻。** 本体有 12 语种入口与目录，但双入口、五语种词条只约四分之一、无服务端记忆；Jarvis 七种只 en/zh 全词条，其余五种各 4 词加英文回退，且界面按钮只能 en/zh 互切。sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 12:58:39、taken 12:58:40 北京时间，延迟 18.82 秒，latency_unknown=false，开工行 12:58:41 两行齐；不自销账。
- 依据定版：语言集成总设置、无独立入口、默认英文、首批 en/es/de/fr/ja/ko/zh、自选优先、服务端记忆、缺词回退英文、不绑地理。

## 本体真数（sb434 仓头 05e23218 亲数）

- `public/index.html` 142,367B，sha256 `7a9b6ba3…63cfe`。总设置语言行 `setting-ui-language-row` 恰 1、下拉 `setting-ui-language` 恰 1、12 选项 en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl，默认 selected=en。
- **偏差一·双入口仍在**：菜单 `locale-toggle` 恰 1，内含 12 个 `data-locale-val` 按钮（en/it/zh/ja/ko/de/fr/es/pt/nl/sv/pl），与总设置下拉并存，违「无独立入口」。本地撤除补丁已备未入本体。
- `public/js/i18n.js` 321,935B，目录 12 种 en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl，`SB_SUPPORTED_LOCALES=Object.keys(I18N_CATALOGS)`。叶子词条亲数：en 1,124、zh 1,125（缺 en 键 0）、it 1,124（缺 0）；**首批五种 es/de/fr/ja/ko 各只有 276 条，缺 en 键 849 条（覆盖约 24.6%）**，其余 pt/nl/sv/pl 同为 276/缺 849。`t()` 缺词回退英文成立（i18n.js:2765-2770），所以界面能切、不白屏，但五语种大面积英文混排，不能称七种全量。
- **偏差二·服务端记忆未接**：`setLocale()`（i18n.js:2848）只写 localStorage `sb-locale` 后 reload，`readStoredLocale()` 只读本地；public/src 内 `settings/language` 命中 0，`ui_language` 仅目录面 `cockpit_ui_language` 不读写用户偏好。换设备不恢复。

## Jarvis 真数（mesh/design/cockpit-jarvis-latest-20261227 亲跑）

- index.html 15,795B sha256 `d8507a8c…baefb`；app.js 80,568B sha256 `0b22d5c3…408c1`。`verify.py` 亲跑 exit 0：test 93/93、verify 5/5 verdict=过、deployed=False、charged=False、sellable=0，含 seven_langs PASS。
- `LANGS7=['en','zh','es','de','fr','ja','ko']`（app.js:540），`setLanguage7()` 认七种、非法值拒。**但全词条只有 en/zh 两套；es/de/fr/ja/ko 各只覆盖 store/settings/send/membership 4 词，其余整表英文回退**（app.js:541-546）。
- **界面入口只有 en/zh**：顶栏按钮 `EN / 中文`（index.html:29），点击在 en/zh 间互切（app.js:149）；总设置 settingsBox 只有玻璃/光效/旋转三项（index.html:50-54），无七种下拉。五语种只能代码调用 `setLanguage7`，用户点不到。
- 持久化只 localStorage（app.js:79-82 persist/restore lang），无服务端记忆，与本体同缺。

## 脚本亲跑

- `lang_code.py --selftest` 10/10；`lang_watch.py --selftest` ok 9 supported=12 first_batch=7 current=`second_entry+no_server_memory`；`language_wire.py` ok 9 steps=8 supported=7 default=en。均 exit 0，本地闸能跑、未入本体。

## 缺口谁动

1. 指挥官/唯一操作人施工本体：撤 `locale-toggle` 第二入口（补丁已备）→ 总设置下拉只留首批七种或裁定 12 种口径 → es/de/fr/ja/ko 词条补齐至缺键 0 → 服务端偏好列/API/MCP 接通，换设备回读验收。
2. Jarvis 入本体前：总设置加七种下拉接 `setLanguage7`、五语种词条补全或明标回退、语言偏好走服务端；不按 seven_langs 一项 PASS 冒充七种全量。
3. 掌舵人不用动手；默认英文、缺词回退英文已成立，不绑地理无反证。

边界：只读亲数亲跑+落件，未改本体/Jarvis、未部署、未收费、未推仓、未发信、未碰生产/D1/凭证、未删件。
