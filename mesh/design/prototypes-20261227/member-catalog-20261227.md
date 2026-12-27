# 会员目录端点补丁副本（2026-12-27 S2）

判定：目录唯一源端点补丁副本实测 7/7 过；本体未改、真数未翻，sellable=0、charging=false。开关账 begin ack 2026-12-27 13:58:52、taken 13:58:53 北京时间，延迟 25.34 秒，ledger_start 13:58:56 两行齐；交付行未投不冒充。不自销账，待主席验收。

## 缺口（亲核）

- 贾维斯 `loadCatalogue()` 拉 `/api/membership/catalogue`，本体无此端点：防火墙窄路由只有 status/intent/webhook 三条，`membershipDeps.catalogue=[]`，价格面永远显「—」。
- 目录唯一源已在：档位数值配置 `membership_tier_config` 一行 + `planPackageFourTierWithConfig` 派生面（数值/价不写死、改数值不发版），只差端点把这面送到驾驶舱。

## 补丁（副本 /tmp/member-catalog，patch scripts/member_catalog.patch 6,988B sha256 e49cd546…2967）

1. 防火墙：新增 `GET /cockpit/api/membership/catalogue`（kind=catalogue，maxBody 0），仍在会员窄前缀内，会员系统地址不外露。
2. 路由核：`loadCatalogue` 注入面；无注入 503 catalogue_closed、源坏/抛错 503 catalogue_unavailable，均 sellable=0、price=null fail-closed；成功 200 带 catalogue+sellable=0。限流走 status 档、冻结账号 403 照旧（先限流后回读账号行）。
3. 接线：`membershipDeps.loadCatalogue` = `planPackageFourTierWithConfig(loadStoredTierConfig(DB) ?? defaultTierConfig())`——唯一源是档位配置行，损坏行抛错走 503 不静默回落默认。
4. 贾维斯：fetch 改同源 `/cockpit/api/membership/catalogue`，读 `catalogue.tiers[].tier/price_cents`，price_cents=null 显「—」不硬编码兜底价。

## 实测

- vitest 副本 7/7 过：路由登记、无源 503、成功 200 四档面、源抛错 503、POST 不受理、冻结 403、限流 429。
- 干净副本 `git apply` 补丁后四文件与补丁副本逐字节 cmp 一致。
- 本体四文件哈希前后一致未动（firewall fa3b804c…、routes-core f466f900…、cockpit-auth 051f6aa8…、app.js 789e5533…）。

## 缺口谁动

唯一操作人套补丁入本体→typecheck/既有 membership 测试→部署后目录回读（四档数值与后台配置一致、改价不发版生效）才销账；真收费仍走法律闸+掌舵人首收，sellable=0 不变。掌舵人不用动手。

边界：只副本补丁+实测+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
