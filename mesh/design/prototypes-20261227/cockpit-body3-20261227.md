# 驾驶舱本体三 · 用户级语言存储一人一行（2026-12-27）

- 线：S4 `liudi-cockpit-body3-s4-1227`，不自销账，待主席验收。不改本体。
- 开关账 begin ack/taken 2026-12-27 14:33:17 北京时间，延迟 21.43 秒，latency_unknown=false，ledger_start 14:33:18 两行齐；交付行未投不冒充。
- 图纸行：驾驶舱图纸「语言」节——语言一个按钮十二语言、用户级语言存储一人一行换设备不丢、语言基础功能不设会员开关。
- 真缺口亲核仓头 `dd024f33`：本体 `language_prefs`/`/me/language` grep 0；现行服务端记忆是部署级共享 `UI_LANGUAGE` 配置行（PATCH /config 管理员专用、最后写入者覆盖所有人，普通用户静默本地兜底），不是一人一行。

## 补丁（副本实测，本体未套）
- 补丁 `scripts/cockpit_body3.patch` 六文件：新增 `src/lib/language-pref-core.ts`（language_prefs 一人一行、十二码 CHECK+白名单、垃圾写前拒零 D1 写、无行=null 跟随默认、clear 重置、解析序本人行>团队默认>en，照 sound_prefs 同路 additive 回滚无操作）；`cockpit-ui-backends` health 加 get/set/clear_language_pref 只读写本人行；UI 白名单 health 加三面；`db/init` 加表 DDL；前端 `i18n.js` sync/setLocale 改走同源 `/cockpit/api/call` health 本人行面，不再 PATCH 共享配置，失败本地兜底不变；新增单测。
- 实测副本 vitest 新测 4/4 + sound-pref 3/3 exit 0；node --check i18n.js 过；本体 `git apply --check` 过未套入，本体三文件 sha256 施工前后一致、language-pref-core 本体不存在。
- 既有红明标：cockpit-ui-language.test 5 红（276 旧口径等）改前改后同数，非本批引入。

## 缺口谁动
唯一操作人套补丁入本体→部署两账号各选语言互不覆盖+换设备回读截图才销账；团队默认行与本人行解析序前端现为无行保本地，部署时核。掌舵人不用动手，部署/首收/价格/法律闸归掌舵人。

边界：只补丁副本+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。sellable=0、charging=false，真数未翻。请主席整批推仓。
