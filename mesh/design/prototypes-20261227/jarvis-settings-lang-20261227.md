# 贾维斯总设置语言（S3）

判定：十二语言下拉移入总设置补丁副本实测过，本体未改、真数未翻，sellable=0。

- 开关账 begin ack 2026-12-27 13:55:28、taken 13:55:29 北京时间，延迟 18.91 秒，ledger_start 13:55:30 两行齐；交付行未投不冒充。
- 现状：仓头 `2e04fc80`，贾维斯 index.html 18,512B sha256 `01e0d696…b17f`，十二语言下拉在顶栏 header，settingsBtn 开 settingsBox（玻璃/光/旋转三项）。
- 补丁副本 `/tmp/jarvis-settings-lang/index.html` 18,577B sha256 `c51b9232…65b9`：下拉原样移入 settingsBox 首行，加 label「Language 语言」，顶栏不再有语言下拉；id="lang" 仍唯一 1 个且位于 settingsBox 内、displayBox 前，app.js onchange/applyLang 按 id 取值不断线。
- 副本 verify.py 93/93、5/5 verdict=过，deployed=False charged=False。
- 补丁 `scripts/jarvis_settings_lang.patch` 6,900B sha256 `76f97d5c…cf5`（a/b 仓内路径）。
- 本体未改：index.html 哈希前后一致，git 本体目录干净。

缺口谁动：唯一操作人套补丁入本体→重拍截图（开总设置见语言下拉）→evidence 重生，主席验收才销账；贾维斯全量词条接本体 i18n 另线；掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
