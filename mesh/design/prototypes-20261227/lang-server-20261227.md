# 语言服务端记忆三处补丁副本 2026-12-27

判定：三处补丁副本实测 7/7 过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:51:53、taken 13:51:54 北京时间，延迟 24.64 秒，latency_unknown=false，开工行 13:51:57 两行齐；交付行未投不冒充。
- 补丁 `scripts/lang_server.patch` 4,193B sha256 `992a33c4…aa0b`，a/b 仓内路径，干净副本 git apply 后与补丁副本逐字节 cmp 一致。
- 三处：① `src/config.ts` 加 `UI_LANGUAGES` 十二码 + `DEFAULTS.UI_LANGUAGE="en"` + RULES string + validateStrict 白名单（非十二码拒）；② `setLocale` 改 async 先 PATCH /config {UI_LANGUAGE} 再写 localStorage reload，失败回落本地；③ `initI18n` 启动 `syncLocaleFromServer` 拉 GET /config，服务端为准覆盖本地，每会话至多 reload 一次防环。
- 副本 config.ts 31,847B（本体 31,409B）、i18n.js 833,498B（本体 831,960B），node --check 语法过；mock 实跑 7/7：服务端 ja 覆盖本地 en 并 reload 一次、同会话不重拉、setLocale fr 先 PATCH 后本地、非法码拒、白名单十二码与 SB_SUPPORTED_LOCALES 对齐。
- 本体未改：i18n.js sha256 `ebc21fa7…6a1`、config.ts `92a50654…491` 前后一致。

## 缺口谁动
唯一操作人套补丁入本体→typecheck/测试→部署后跨设备同语言回读才销账。注意 PATCH /config 现为 admin-only 且 config 是部署级非用户级：非管理员自动回落本地，多用户各选语言须另裁用户级存储面。掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
