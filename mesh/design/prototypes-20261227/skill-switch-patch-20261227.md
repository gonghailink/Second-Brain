# 技能中心开关行补丁 · 两案待裁（2026-12-27 S2）

代码 `liudi-skill-switch-patch-s2-1227`。真功能施工，不自销账，待指挥官验收。
开工登记：ack/taken 2026-12-27 07:55:02 北京时间，真延迟 45.95 秒，latency_unknown=false，开工行 07:55:03。
仓头亲核：sb434 fetch 后 HEAD=origin/main=`0d530b94`、工作树脏 0；本体 `src/lib/entitlement.js` 开关表 29 行，`skill_center` 缺行（五中心档位对版闸技能中心 `pending_ruling/switch_row_missing`）。骨架 `five_centers.py` 技能中心 tier=free、default_on=True。
旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1（08:00 窗再核）。

## 两案补丁（本地副本，未改本体）

档位参数 pending，默认不自裁；两案 `minTierStatus` 均 `draft`，裁定+定版前不冒充 finalized。

| 案 | 补行 | 插入处 | patch 件 |
|---|---|---|---|
| free 默认开案 | `skill_center` basic / minTier=free / draft | basic 段 `dev_assistant` 后（basic 6→7） | `skill-switch-free-20261227.patch` 2,439B sha256 `4f832a9e…0ab8` |
| advanced 案 | `skill_center` advanced / minTier=medium / draft | `task_center` 后（advanced 23→24） | `skill-switch-advanced-20261227.patch` 3,029B sha256 `66fcd5a5…5968` |

两案均同步计数注释（Registry 29→30 行、全量汇总 29→30 行）。工作副本在 `wiki/skill-switch-patch-work/`（orig + free/ + advanced/，各带 tier_charts.js 供 require）。
验证脚本 `wiki/scripts/skill_switch_patch_check.py` 7,925B sha256 `d92e488a…f14c`，py_compile 过，亲跑 exit 0：`selftest ok pass=18 variants=2 rows=29->30 tier_mode=pending sellable=0`。
两 patch 在干净副本 `git apply --check`+apply 成功且与工作副本 cmp 一致；两副本 `node --check` 过。

## 验证真数

开关表解析（`centers_tier_check.parse_entitlement`）：本体 29 行无 skill_center → 两案各 30 行，skill_center 行解析对版。

判定逻辑（node require 副本亲跑）：
- free 案：free 档无 grant `canUse=true/basic_free`；发放校验 `basic_free_no_grant_needed`；summary total=30；PRICE=null。
- advanced 案：free 档 `tier_below_min_tier`；medium 无 grant `needs_entitlement`（档位只管资格、不自动开通）；medium+grant `advanced_entitlement`；管理员 `admin_superset`；发放校验 free 拒、medium ok；summary total=30；PRICE=null。

`centers_tier_check` 对技能中心（闸映射 skill primary 现为 None 系缺行期写法，验证时内存补 primary=`skill_center`，未改闸本体；正式施工须同步改映射）：
- free 案无裁定：`pending_ruling/tier_equal_but_draft`；裁 free 仍 `tier_matches_ruling_but_draft`（须定版 finalized 才 ok，模拟已验 ok）；裁 medium：`needs_fix_both`。
- advanced 案无裁定：`pending_ruling/tier_mismatch skeleton=free entitlement=medium_draft`；裁 free：`needs_fix_entitlement`；裁 medium：`needs_fix_skeleton`（骨架 free 须改，改后+finalized 模拟 ok）。

## 边界与下一步

只做本地副本两案补丁+验证，未改仓内本体、未推仓、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
下一步：指挥官裁技能中心档位（free 默认开 / advanced）后，唯一操作人单提交应用对应 patch + 同步 centers_tier_check 映射 primary + minTierStatus 定版 + 仓内测试回读；裁另一案则对应 patch 作废。
