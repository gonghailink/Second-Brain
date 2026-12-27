# 创作中心档位补丁（2026-12-27，S2 `liudi-creation-tier-patch-s2-1227`）

判定：两案补丁在本地副本建成、亲跑 23/23——档位 pending 不自裁，
未改仓内本体/骨架原件、未部署，sellable=0、charging=false。

## 冲突面（亲核，仓头 9cee180b）

- 骨架 `five_centers.py` creation：tier=entry、default_on=False。
- 本体主行 `document_creation`（entitlement.js:41）：basic/free/finalized。
- 候选行 `document_creation_advanced`（entitlement.js:57）：
  advanced/medium/draft，为高级创作面，是否与创作中心同档另裁，两案均不动。
- `centers_tier_check` 现状 creation=`pending_ruling
  tier_mismatch skeleton=entry entitlement=free`；
  模拟裁 entry→`needs_fix_entitlement`、裁 free→`needs_fix_skeleton`，
  亲跑两 ruling 输出对版。

## 两案

- 案A 裁 entry 改本体（`creation-tier-entry-20261227.patch` 2,284B
  sha256 `3d93d704…58ef5`）：`document_creation` 移出 basic 段
  （basic 段全员免费口径不容 entry），改 advanced/entry/finalized
  入 advanced 段、排在 `document_creation_advanced` 前；
  分布注释 free6/entry8/medium15→free5/entry9/medium15，
  basic6→5、advanced23→24 注释同步。开关表仍 29 行。
- 案B 裁 free 改骨架（`creation-tier-free-20261227.patch` 1,254B
  sha256 `4f69c8cb…3e01`）：骨架 creation tier entry→free 且
  default_on False→True（与骨架 free 中心默认开口径对齐），
  同步其 selftest 断言（creation free 默认开）；本体不动。

## 验证（`scripts/creation_tier_patch_check.py` 8,516B sha256 `1fdc084d…530`）

亲跑 exit 0 `selftest ok pass=23 fail=0 pending_ruling=creation sellable=0`：

- 案A 补丁后裁 entry→ok、无裁定档位等+finalized→ok；
  反裁 free→`needs_fix_both`（补丁作废信号）；候选行不变；
  basic5/advanced24 分布对版。
- 案B 补丁后裁 free→ok、无裁定→ok；反裁 entry→`needs_fix_both`；
  案B 骨架 selftest 子进程过。
- 两 patch 干净副本 `git apply --check`+apply 后 cmp 一致；
  案A 本体副本 `node --check` 过。
- 工作副本 `creation-tier-patch-work/`（orig/两案对照）。

## 边界与下一步

只做本地副本两案补丁+验证，未改仓内本体/骨架原件、未推仓、未发信、
未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、
chainClosed=0、sellable=0，embedding 仍 DEGRADED。
下一步指挥官裁 entry/free（并裁 `document_creation_advanced`
是否同档）后唯一操作人应用对应 patch+仓内测试回读，裁反案则另一
patch 作废。不自销账，待指挥官裁档位+验收。
