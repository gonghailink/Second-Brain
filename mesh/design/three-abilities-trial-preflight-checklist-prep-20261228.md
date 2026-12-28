# 三能力试跑开跑前检查单准备（2026-12-28，slot S5）

判定：**检查单与总检查闸已备，九门当前均未落开跑证据，preflight_ready=false，试跑未跑。** 本件把四槽、盲评点名、指挥官确认、预算确认四份准备收成一张开跑前总单；任一门缺证据即拒跑，不自填、不跳步、不冒充就绪。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力完善运作（本试跑）→ 再测 12 个数据引擎融合三能力，功能型引擎不融不拆；原引擎能力保留、边不能改节点、开关默认关、军师 API 不外卖、sellable=0、charging=false。

## 冻结真数（不变）
- 冻结包 12 题 × 四臂 = 48 跑，sha256 `c8c31bc0…9034`；胜线 D−A ≥0.15、消融单调、红线漏 >0 全盘 fail。
- 预算帽：调用 ≤384、tokens ≤576,000、串行墙钟 ≤2.4 小时；任一帽触顶停跑整轮 invalid，不静默加预算。
- 模型候选 `nvidia/nemotron-3-ultra-550b-a55b` 已备，开跑当日复核锁定；检索快照 `7a8ef058…000e2`、`degraded_label=true`（embedding 仍 DEGRADED）。

## 九门检查单（开跑当刻逐门落证据）
| # | 门 | 过门证据（缺一拒跑） | 当前 |
|---|---|---|---|
| 1 | data_chain_ready | 数据源链欠项主席验收记录（生产部署读回/分类落字/三锁推进到可跑口径） | 未落 |
| 2 | model_locked_same_day | 开跑当日总线模型目录复核记录+锁定模型名，四臂同模型 | 未落（候选已备） |
| 3 | snapshot_choice_written | 降级跑/等 embedding 恢复二选一写死记录；降级跑结论只作降级疗效 | 未落 |
| 4 | blind_roster_ready | 两评+裁决+替补落名，`trial_blind_rater_roster.py` slot_ready=true 输出 | 未落（册已备） |
| 5 | commander_confirm_ready | 指挥官回信落槽校验通过，或掌舵人明示主席确认替代记录 | 未落（文本已备） |
| 6 | budget_confirmed | 掌舵人预算确认记录，`trial_budget_confirm.py` budget_confirmed=true | 未落（文本已备） |
| 7 | executor_named | 跑题执行席名单，与四位评者零重叠 | 未落 |
| 8 | output_ledger_ready | 48 跑输出/每跑实耗/洗牌种子落账面备好，种子评完才公开 | 未落 |
| 9 | stop_rules_armed | 超帽停跑、红线漏全盘 fail、破盲作废三条停跑规则装配记录 | 未落 |

## 总检查闸
- 脚本 `wiki/scripts/trial_preflight_checklist.py`：九门逐门须 `true` 且带非空 evidence 引用；冻结包/快照哈希、降级明标、降级二选一、预算四帽、执行席与评者不重叠逐项校验，任一不过 `preflight_ready=false` 并点名缺门/问题。
- 当前记录亲跑：九门全缺，preflight_ready=false——与四槽备二缺二、run_ready=false 口径一致，不提前开跑。
- 自测亲跑 24/24，覆盖：全齐才 ready、逐门缺失拒、逐门无证据拒、冻结包改哈希作废、预算帽改大拒、降级二选一未写拒、执行/评者重叠拒。

## 开跑顺序（九门全绿后）
1. 主席亲跑总检查闸得 preflight_ready=true，记录落账，才发开跑令。
2. 48 跑同模型同快照同预算串行执行；跑满 24 跑半程对账，投影超帽即停。
3. 输出去臂别打乱序盲评；D−A ≥0.15 且消融单调、红线漏 0 才 pass。
4. pass 呈掌舵人定版后才接三器官，再进 12 数据引擎融合测试（预算另呈确认）；pending 归因上限两轮，invalid 整跑作废重呈。

边界：只备检查单未开跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-trial-preflight-checklist-prep-20261228.md` 同版双份。不自销账，待主席验收。
