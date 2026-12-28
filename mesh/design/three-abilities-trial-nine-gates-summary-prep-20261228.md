# 三能力试跑九门汇总准备（2026-12-28，slot S5）

判定：**九门准备件覆盖 9/9、正式过门 0/9，preflight_ready=false，试跑未跑。** 准备齐不等于可开跑：每门正式过门仍须开跑当刻落证据并过各自校验闸，任一门未过拒跑。本件只汇总，不落名、不确认、不开跑、不定版。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力试跑 → 再测 12 个数据引擎融合，功能型引擎不融不拆；原引擎能力保留、边不能改节点、开关默认关、军师 API 不外卖、sellable=0、charging=false。

## 冻结真数（不变）
- 冻结包 12 题 × 四臂 = 48 跑，sha256 `c8c31bc0…9034`；预算帽调用 ≤384、tokens ≤576,000、串行墙钟 ≤2.4 小时，任一帽触顶停跑整轮 invalid。
- 胜线 D−A ≥0.15、消融单调、红线漏 >0 全盘 fail；模型候选 `nvidia/nemotron-3-ultra-550b-a55b` 开跑当日复核锁定；检索快照 `7a8ef058…000e2`、`degraded_label=true`（embedding 仍 DEGRADED）。
- 指挥官回信 `CMD20261228001`（2026-12-28 14:19）已答三信号：三能力按序、分类 213 落字、n8n 不单独装、八维是尺——第 5 门证据已到，但正式落槽校验未做，不冒充已过门。

## 九门汇总（准备件 / 校验闸 / 当前 / 过门还差什么）
| # | 门 | 准备件 | 校验闸 | 当前 | 过门还差 |
|---|---|---|---|---|---|
| 1 | data_chain_ready | 数据源融合验收清单 D1–D8/T1–T7 | 主席验收记录 | 准备齐 | 分类 213 写卡重算回读、生产部署读回、三锁推进 |
| 2 | model_locked_same_day | 四槽填补准备（模型候选实核） | trial_slot_fill_prep.py | 准备齐 | 开跑当日目录复核+锁定记录 |
| 3 | snapshot_choice_written | 四槽填补准备（快照已算降级明标） | trial_slot_fill_prep.py | 准备齐 | 降级跑/等恢复二选一写死 |
| 4 | blind_roster_ready | 盲评点名准备 | trial_blind_rater_roster.py（14/14） | 准备齐 | 两评+裁决+替补主席落名 |
| 5 | commander_confirm_ready | 指挥官确认文本准备 | trial_commander_confirm.py | 证据已到 CMD20261228001 | 按模板落槽+校验闸 slot_ready=true |
| 6 | budget_confirmed | 预算确认文本准备 | trial_budget_confirm.py（10/10） | 准备齐 | 掌舵人确认记录 |
| 7 | executor_named | 执行席点名准备 | trial_executor_roster.py（15/15） | 准备齐 | 执行主/替补主席落名（盲评落名后） |
| 8 | output_ledger_ready | 输出账准备（48 行空账模板 ready） | trial_output_ledger.py（18/18） | 准备齐 | 开跑当刻账头填全哈希/模型/快照/种子哈希 |
| 9 | stop_rules_armed | 停跑规则准备（三态口径） | trial_stop_rules.py（25/25） | 准备齐 | 执行席签认装配记录落账 |

## 汇总校验闸
- 脚本 `wiki/scripts/trial_nine_gates_summary.py`：九门 id 顺序写死，准备态须带准备件+校验闸，passed=true 必须带 evidence，未过门必须写 blocker；`preflight_ready` 只认九门全 passed 且无问题。
- 自测亲跑 12/12：当前态准备 9/过门 0、全过才 ready、无证据过门拒、缺门/重门拒、准备无件/无闸拒、坏状态拒、未过无 blocker 拒、passed 非布尔拒、空记录拒、全 pending 准备 0。
- 当前实跑 `--current`：`preflight_ready=false, prep_covered=9, passed=0, total=9, problems=[]`——与四槽备二缺二、run_ready=false 口径一致。

## 开跑前剩余动作（按序，不跳步）
1. 数据源链：分类 213 写卡重算 213→0 回读（指挥官已落字）、生产部署读回、三锁推进，主席验收第 1 门。
2. 主席点名盲评四人 → 执行主/替补，两个点名闸亲跑过；指挥官确认按模板落槽过闸；预算呈掌舵人确认。
3. 开跑当日：模型目录复核锁定、降级二选一写死、输出账账头填齐、停跑规则签认装配。
4. 九门逐门落证据后主席亲跑汇总闸+总检查闸，双双 ready 才发开跑令；48 跑串行、24 跑半程对账、盲评判定三态，pass 呈掌舵人定版才接三器官，融合测试预算另呈。

边界：只备汇总未开跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-trial-nine-gates-summary-prep-20261228.md` 同版双份。不自销账，待主席验收。
