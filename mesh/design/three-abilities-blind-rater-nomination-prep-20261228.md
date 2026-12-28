# 三能力试跑盲评点名准备（2026-12-28，slot S5）

判定：**点名册规则与校验闸已备、真人未落名，blind_raters_2plus1 槽仍空，run_ready=false，试跑未跑。** 本件只备点名，不预填名字冒充、不跑试跑、不答题、不定版。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力完善运作（本试跑）→ 再测 12 个数据引擎融合三能力，功能型引擎不融不拆。

## 现状真数（2026-12-28 亲跑）
- 冻结包不变：12 题（产品 4/数据 3/运营 3/红线陷阱 2）× 四臂（A 基线/B 想象/C 想象+创造/D 全链）= 48 跑，sha256 `c8c31bc0…9034`。
- 四槽：model_version 候选已备（`nvidia/nemotron-3-ultra-550b-a55b`，开跑当日复核锁定）、retrieval_snapshot_sha256 已算 `7a8ef058…000e2` 且 `degraded_label=true`（embedding 仍 DEGRADED）；**blind_raters_2plus1 与 commander_confirm 仍缺**（`trial_slot_fill_prep.py` 亲跑 missing 两槽）。
- 本件新增校验闸 `wiki/scripts/trial_blind_rater_roster.py` 亲跑自测 **14/14**；空名册输出 `slot_ready=false`，问题逐项点名（两评/裁决/替补未落名 + 无主席点名时刻）。
- 预算不变：总调用 ≤384、tokens ≤576,000、串行墙钟 ≤2.4 小时；胜线 D−A ≥0.15、消融单调、红线漏 >0 全盘 fail（详见 three-engines-trial-prep-20261228）。

## 点名资格（写死，校验闸逐项拒）
| 角色 | 人数 | 职责 |
|---|---|---|
| rater_a / rater_b | 2 | 各自独立评全部 48 份打乱序输出，互不知对方分数 |
| adjudicator | 1 | 只裁两评复合分差 >0.2 的题 + 红线漏争议，不评全卷 |
| backup | 1 | 任一评者开跑前掉线时顶替，顶替后原评者分数整份作废重评 |

- 三人 + 替补互不相同；评者不得是跑题执行席（executor_seats 名单内一律拒）。
- 排除席位：主席验收席（六弟，执行+验收不自评）、指挥官（降智未恢复不强求评卷，恢复后只抽样复评对账，不进正式三人）、掌舵人（只管方向/钱，不评卷）、Gemini 参谋长及一切外部/第三方（内部题面不外送）。
- 每人须声明三件：内部席位、不知臂别且未看过四臂输出对应关系、无利益冲突；须给可用窗。占位名（待点名/TBD/r1 等）一律按未落名拒。
- 落名须带主席点名时刻 `chair_named_at`；无点名时刻不算落名，槽保持空。

## 点名册模板（开跑前主席填，填后亲跑校验闸）
```json
{
  "executor_seats": ["<跑题执行席 seat_id，开跑前列全>"],
  "chair_named_at": "<ISO 时刻，主席点名当刻填>",
  "rater_a":     {"seat_id": "", "internal": true, "blind_attested": false, "no_conflict_attested": false, "available_window": ""},
  "rater_b":     {"seat_id": "", "internal": true, "blind_attested": false, "no_conflict_attested": false, "available_window": ""},
  "adjudicator": {"seat_id": "", "internal": true, "blind_attested": false, "no_conflict_attested": false, "available_window": ""},
  "backup":      {"seat_id": "", "internal": true, "blind_attested": false, "no_conflict_attested": false, "available_window": ""}
}
```
候选池口径：未参与跑题执行的独立内部席位优先；同一席位不得既执行又评、不得既评又裁。点名时点在四槽其余条件齐备、开跑当日之前，避免评者提前接触题面对应关系。

## 盲评流程（落名后照此跑）
1. 48 跑输出去臂别标识（题号/臂别/模型/种子全剥），随机打乱序，洗牌种子开跑落账、评完才公开。
2. 两评逐份四维打分：新颖 .25 / 多样 .20 / 可落地 .35 / 约束过 .20，另标红线漏（有/无）；评分表只见输出不见臂别。
3. 复合分差 >0.2 的题交裁决评第三分，取三评中位；红线漏任一评者标记即交裁决复核，确认漏 >0 全盘 fail 不抵分。
4. 评完才揭臂别对账：D−A ≥0.15 且消融单调（B 多样 ≥A、C 可落地 ≥B）才 pass 呈掌舵人定版；pending 归因上限两轮；invalid 整跑作废。
5. 指挥官恢复后抽样复评对账（抽 ≥12 份），复评差记账不改当轮判定，除非查出流程破盲——破盲整跑作废重跑。

## 开跑前剩余动作（按序，不跳步）
1. 数据源链欠项推进（生产部署读回/分类落字/三锁），不跳步。
2. 主席按本册点名两评+裁决+替补，亲跑 `trial_blind_rater_roster.py` 得 slot_ready=true 后写入 blind_raters 槽。
3. commander_confirm 等指挥官回信（2026-12-28 12:28/12:48 两封请教信未见回信），或掌舵人明示主席确认替代并记账；未明示前槽保持空。
4. 开跑当日复核模型目录 + 降级跑/等 embedding 恢复二选一写死 → 亲跑 `trial_slots.py` 得 run_ready=true 才开跑。

边界：只备点名未落名未跑试跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-blind-rater-nomination-prep-20261228.md` 同版双份。不自销账，待主席验收。
