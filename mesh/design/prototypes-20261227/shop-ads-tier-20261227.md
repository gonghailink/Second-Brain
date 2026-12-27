# 商店广告档位补丁（S5 · liudi-shop-ads-tier-s5-1227）

判定：两案补丁在本地副本建成、判定闸亲跑 13/13；档位 pending_ruling 不自裁，未改仓内本体、未部署、未收费 sellable=0、charging=false。

## 偏差亲核（仓头 9cee180b，HEAD=origin/main，脏 0）
- 骨架 `wiki/scripts/shop_ads.py`：打广告 medium 及以上，entry 只开店不投广告。
- 本体 `src/lib/entitlement.js:53`：`virtual_ads` advanced/minTier=entry/minTierStatus=finalized（virtual_shop 同 entry/finalized）。
- 两面不一致，闸判定 `state=pending_ruling`，裁定待指挥官。

## 两案补丁（本地副本 wiki/shop-ads-tier-work/，本体未动）
- A 案（骨架 medium 胜）：`wiki/shop-ads-tier-caseA-20261227.patch` 改 entitlement 副本 virtual_ads minTier entry→medium；干净副本 patch 套用 cmp 一致，node --check 过。影响：entry 档失去投广告资格（finalized 行改档，须指挥官落字）。
- B 案（本体 entry 胜）：`wiki/shop-ads-tier-caseB-20261227.patch` 改骨架副本 can_advertise medium+→entry+ 并同步自测断言；套用 cmp 一致，副本自测 ok。影响：骨架口径作废，entry 可投广告。
- 裁哪案施工哪案，另一案作废；施工时单提交+仓内测试+回读。

## 佣金三口径分离校验（判定脚本 wiki/scripts/shop_ads_tier_check.py）
- 商品销售佣金默认 10%（开发者 90%，不卖不收，可配披露）；广告费 0/已取消；数据代理平台 60–70%（代理 40–30%）。三口径字段分离、串账检出。
- 亲跑：`--selftest` exit 0，pass=13（偏差 pending、两案对版、广告费非零检出、代理率 50/80 越界检出、70 过、军师 API 出售检出、空配置 fail-closed、sellable=0）。
- 无参运行输出 body=entry / skeleton=medium / pending_ruling / commission_problems=[]。

## 边界
只做本地副本补丁+判定闸，未改仓内本体、未推仓、未发信、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
begin ack 2026-12-27 08:07:05、taken 08:07:07 北京时间，真延迟 29.88 秒，latency_unknown=false，开工行 08:07:08。旁证 REFERENCE 24,699B 子弹头 grep 1（09:00 窗再核）。
