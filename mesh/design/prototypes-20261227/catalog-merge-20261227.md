# 目录合并副本（2026-12-27 S1）

判定：会员目录补丁与任务路由合并副本实测 17/17 过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

- 开关账 begin ack 2026-12-27 14:00:53、taken 14:00:54 北京时间，延迟 21.35 秒，ledger_start 14:00:55 两行齐；交付行未投不冒充。
- 现状亲核（仓头 6063c1b9）：任务路由已入本体（防火墙 tasks 第四窄路、前端同源 `/cockpit/api/membership/tasks`），会员目录补丁未入（贾维斯仍拉旧 `/api/membership/catalogue`、防火墙无 catalogue 路）。两补丁同碰 firewall+routes-core，直接叠套冲突 3 文件。
- 合并副本 `/tmp/catalog-merge` 以当前本体为底手工合并：①防火墙 kind 加 `catalogue`、窄路表 4→5 路（intent/status/webhook/tasks/catalogue）；②路由核加 isCatalogue 面（目录 handler 随补丁入、限流序 intent 走 intent 档、tasks 走 tasks 档、status/catalogue 走 status 档，目录无源/抛错 503 sellable=0 fail-closed）；③cockpit-auth 目录接线随补丁干净入（唯一源档位配置行）；④贾维斯 fetch 改同源 `/cockpit/api/membership/catalogue` 读 `catalogue.tiers[].tier/price_cents`，null 显「—」不硬编码。
- 合并补丁 `scripts/catalog_merge.patch` 6,073B sha256 `738932ca…5168`；干净副本 git apply 后四文件与合并副本逐字节 cmp 一致。
- 实测：合并面临时 vitest 5/5（路由表 5 窄路、目录 200 sellable=0、无源 503、任务面仍自己列表、未知路 null）+ 既有 membership-routes-core 12/12，共 17/17 过；临时测试文件已删，本体三文件测后逐字节还原（firewall f82faa21…、routes-core 81e81eec…、cockpit-auth 051f6aa8…、app.js 4ad471a7… 哈希未动）。

缺口谁动：唯一操作人套合并补丁入本体→typecheck/会员路由测试→部署后目录四档回读+真任务回读截图才销账；真收费法律闸+掌舵人首收，sellable=0 不变。掌舵人不用动手。

边界：只合并副本实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
