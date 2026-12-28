# duplicate49 name/official_gate 冲突具名施工准备（S3夜线补位，2026-12-28）

判定：待补——施工法已备齐可开工，代码未改。分歧实数已亲核（name 29/49、official_gate 18/49，见 duplicate49-per-source-list-20261228.md），首卡静默代表漏洞属实；本件只备施工，不删卡、不改账。

## 漏洞定位（亲核代码）

- `src/lib/data-source-ledger-core.ts` `firstClean(snaps, fields)`（:133）：按文件名排序逐卡逐字段取首个非空（含嵌套 `door`），多值分歧不具名。
- 受影响字段六处（:281-294）：`name`、`official_gate`（official_gate/official_door/official）、`api_gate`（endpoint/api_gate/api_door）、`licence_note`、`country`、`region`。
- 已有正例：`category_conflicts`（多主类具名+分类置 null）、`unclassified`（无效具名原因）、许可最严胜——新冲突具名照此式，不另起机制。

## 施工设计（单核改动，零新依赖）

1. **抽值复用**：新增 `cleanValues(snaps, fields): string[]`，逐卡用与 `firstClean` 完全相同的取值序（字段序+嵌套 door+cleanStr）取每卡一值，空值跳过，去重保序。`firstClean` 改为 `cleanValues(...)[0] ?? null`，取值行为零变化（防回归）。
2. **冲突收集**：返回值新增 `field_conflicts: {source_id, field, values, card_files}[]`，field ∈ name/official_gate/api_gate/licence_note/country/region；`values.length > 1` 才入列，按 source_id→field 序稳定输出。单卡源永不入列。
3. **处置分级（fail-closed，不猜）**：
   - `official_gate`/`api_gate` 冲突 → 行内该字段置 **null**（门面分歧不得首卡代表，三锁 official 推进前必须逐源裁）；api_gate 现分歧 0/49，规则先立防未来。
   - `name`/`licence_note`/`country`/`region` 冲突 → 行内保留首值（展示/注记面）但冲突具名入列，合并删卡前逐件可见；licence 判定仍最严胜不变。
4. **对账数**：reconciliation 新增 `field_conflict_sources`（有任一冲突的源数）与 `official_gate_conflict_sources`，与 category_conflict_sources 并列；sellable/price 钉死不变。

## 验收数（施工后亲跑）

- 真卡 214/127 重跑：`field_conflicts` 中 name 冲突源 = **29**、official_gate = **18**、api_gate = **0**，与逐源清单分歧面逐件对版（清单表 name/official 标记逐行核）。
- official 冲突 18 源行内 `official_gate=null` 全数；无冲突源字段值与改前逐行 diff = 0（防 firstClean 回归）。
- 单元例 ≥5：单卡不入列 / 同值多卡不入列 / name 冲突保留首值+具名 / official 冲突置 null+具名 / 嵌套 door 与平字段同值不误报。scoped tsc 0、相关 vitest 绿。
- 推仓单文件核+测试，零删除或仅 firstClean 内改，ls-remote 回读。

## 顺序与卡点

1. 核改动+测试（本准备后即可施工，无保留域）。
2. 真卡重跑对版 29/18/0，冲突表落 mesh/design 供指挥官逐源裁（保留多卡/合并删卡/拆 id 三选项不变，未裁零删除）。
3. 卡点：official 18 源门面裁定归指挥官；删卡不可逆须清单+裁定齐后另单。country/region 分歧实数未亲核，施工重跑时一并出数，不预估。

不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0。未删卡、未改账、未首抓、未部署。待主席验收，不自销账。
