# 数据中心档位两案补丁（S2，2026-12-27）

代码 `liudi-data-tier-patch-s2-1227`，不自销账，待指挥官裁档位+验收。只收尾、未弹新卡。

## 判定

两案补丁在本地副本建成、亲跑验证 20/20——档位 pending 不自裁，未改仓内本体/骨架原件、未部署，sellable=0、charging=false。

## 冲突面（亲核）

- begin ack/taken 2026-12-27 08:02:05 北京时间，真延迟 36.05 秒，latency_unknown=false，开工行 08:02:06。
- sb434 本地 HEAD=`0d530b94`（与派单仓头一致）、脏 0；fetch 后 origin/main 已进到 `77a2e85c`（CMD434，施工中到达，未合并未处理，交主席）。
- 骨架 `five_centers.py` 数据中心 tier=entry、default_on=False（高级默认关）。
- 本体 `entitlement.js:55` 主行 `data_interface` advanced/minTier=medium/minTierStatus=finalized；候选行 `:47` `data_sale` medium/draft（数据售卖面，与接口面是否同档另裁，两案均不动此行）。
- `centers_tier_check` 现状：data=`pending_ruling tier_mismatch skeleton=entry entitlement=medium`；模拟裁 entry→`needs_fix_entitlement`，裁 medium→`needs_fix_skeleton`（亲跑两 ruling 输出对版）。

## 两案补丁

- 案A 裁 entry 改本体：[data-tier-entry-20261227.patch](data-tier-entry-20261227.patch) 1,371B sha256 `08d3e7cc…0404`——`data_interface` minTier medium→entry（finalized 保留，裁定即定版），分布注释 free6/entry8/medium15→free6/entry9/medium14；`data_sale` 不动。
- 案B 裁 medium 改骨架：[data-tier-medium-20261227.patch](data-tier-medium-20261227.patch) 1,535B sha256 `7fa0da8b…a942`——骨架 data tier entry→medium（default_off 不变），同步其 selftest 三断言（entry 不够/medium 默认关/medium+开开关放行）；本体不动。
- 工作副本 `wiki/data-tier-patch-work/`（两原件+两补丁后副本对照）。

## 验证真数

- 验证脚本 `wiki/scripts/data_tier_patch_check.py` 7,294B sha256 `cb417045…7a85`，亲跑 `--selftest` exit 0：`selftest ok pass=20 fail=0 pending_ruling=data sellable=0`。
- 覆盖：现状冲突三数、裁前两向 needs_fix、案A 补丁后裁 entry→ok（无裁定亦 ok，档位等+finalized）、案A 反裁 medium→needs_fix_both（补丁作废信号）、案B 补丁后裁 medium→ok、案B 反裁 entry→needs_fix_both、案B 骨架 selftest 子进程亲跑过、两 patch 干净副本 `git apply --check`+apply 后 cmp 一致、案A 本体副本 `node --check` 过、开关表仍 29 行、`data_sale` 两案均未动。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep 1（08:00 窗主席已重落）。

## 边界与下一步

只做本地副本两案补丁+验证，未改仓内本体/骨架原件、未推仓、未发信、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。下一步指挥官裁 entry/medium（并裁 `data_sale` 是否同档）后，唯一操作人应用对应 patch+仓内测试回读；裁反案则另一 patch 作废。
