# 五中心档位对版闸（S2 · liudi-centers-tier-check-s2-1227 · 2026-12-27）

判定：对版闸建成并亲跑过——真仓现状五中心全 `pending_ruling`（冲突/缺行不自裁，待指挥官裁）；未改本体、未部署、未收费 sellable=0、charging=false。
开工登记：ack 2026-12-27 07:49:47、taken 07:49:48 北京时间，真延迟 53.61 秒，latency_unknown=false，开工行 07:49:48。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 实物
- 脚本 `wiki/scripts/centers_tier_check.py` 8,037B，sha256 `6d54d6ad…c7c5e`，py_compile 过。
  - 读本体 `sb434/src/lib/entitlement.js` 13,299B（sha `cf1fba2a…f644`）解析开关表 29 行；读骨架 `wiki/scripts/five_centers.py` 1,874B（sha `f247e19c…d810`）五中心口径。
  - 逐中心对照：一致且 finalized 标 `ok`；档位冲突/开关缺行/draft 标 `pending_ruling` 不自裁。
  - 指挥官裁定以 `--ruling '{"task":"free"}'` 传入后，闸判哪一面须改：`needs_fix_entitlement` / `needs_fix_entitlement_missing_row` / `needs_fix_skeleton` / `needs_fix_both`；两面合裁定但仍 draft 不冒充 ok。

## 真仓现状对照（亲跑原文）
| 中心 | 骨架档位/默认 | 本体主行 | 本体 minTier/status | 判定 |
|---|---|---|---|---|
| 技能中心(skill) | free/开 | 缺行 | - | pending_ruling switch_row_missing |
| 数据中心(data) | entry/关 | data_interface | medium/finalized | pending_ruling tier_mismatch skeleton=entry entitlement=medium |
| 创作中心(creation) | entry/关 | document_creation | free/finalized | pending_ruling tier_mismatch skeleton=entry entitlement=free |
| 任务中心(task) | free/开 | task_center | medium/draft | pending_ruling tier_mismatch skeleton=free entitlement=medium_draft |
| 会员中心(member) | free/开 | 缺行 | - | pending_ruling switch_row_missing |

汇总 `{"pending_ruling": 5}`、entitlement_rows=29；`--strict` exit 3（有 pending 即红，供施工前闸用）。
映射说明：数据中心候选行 data_interface（主）/data_sale（medium/draft）皆在表；创作中心候选 document_creation（主，basic/free/finalized）/document_creation_advanced（medium/draft）皆在表——主行取舍本身待指挥官落字，闸不自裁。技能/会员中心在开关表无行（skill/member grep 仅注释命中）。

## 自测与两案合成判定（亲跑）
- `--selftest` exit 0：`selftest ok pass=12 centers=5 pending_real=5 sellable=0`（真仓五 pending、任务冲突原文、技能/会员缺行、两案、draft 不冒充 ok、合裁定才 ok、无裁定等档 finalized=ok）。
- 合成案一裁 free：`--ruling '{"task":"free","skill":"free"}'` → task=`needs_fix_entitlement`、skill=`needs_fix_entitlement_missing_row`，余三中心仍 pending。
- 合成案二裁 medium：`--ruling '{"task":"medium"}'` → task=`needs_fix_skeleton`（骨架 free 须改；本体 medium 仍 draft，定版另须落字）。

## 边界
只做本地判定闸+亲跑，未改仓内本体/骨架、未推仓、未发信、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。五中心档位裁定（尤其任务中心 free vs medium、技能/会员缺行补不补、数据/创作主行取舍）待指挥官，裁后照闸 needs_fix 面施工。不自销账，待指挥官验收。
