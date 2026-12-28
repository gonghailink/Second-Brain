# 三能力九门前置核（2026-12-28 晚，slot S1，只读核）

判定：**九门正式过门 0/9，preflight_ready=false，不跑 trial、不花预算。** 本件只读核每门缺什么/谁动/判定日，依据九门汇总准备件与 CMD20261228002（verdict=revise_first：盲评四席未点名、预算未呈掌舵人确认前不开跑）。冻结真数不变：12题×四臂=48跑、调用≤384、tokens≤576,000、串行≤2.4h、胜线D−A≥0.15、红线漏>0全盘fail。

## 具名表（缺什么 / 谁动 / 判定日）
| # | 门 | 当前 | 缺什么 | 谁动 | 判定日 |
|---|---|---|---|---|---|
| 1 | data_chain_ready | 未过 | 分类213→0已销账；仍缺生产部署读回、三锁0/19推进、主席验收记录 | 指挥官验收+六弟部署读回（生产切换等掌舵人点头） | 数据源链验收日，未定 |
| 2 | model_locked_same_day | 未过 | 开跑当日模型目录复核+锁定记录（候选nvidia/nemotron-3-ultra-550b-a55b已备） | 执行席开跑当日 | 开跑当日 |
| 3 | snapshot_choice_written | 未过 | 降级跑/等embedding恢复二选一写死（embedding仍DEGRADED） | 主席裁定写死 | 开跑前 |
| 4 | blind_roster_ready | 未过 | 两评+裁决+替补四席落名，校验闸slot_ready=true | 主席点名 | 开跑前（revise_first点名项） |
| 5 | commander_confirm_ready | 未过 | CMD001/002证据已到但verdict=revise_first，须改判run_trial后落槽过闸 | 指挥官改判 | 盲评+预算齐后 |
| 6 | budget_confirmed | 未过 | 掌舵人预算确认记录（≤384调用/≤576k tokens/≤2.4h） | 掌舵人确认 | 开跑前（revise_first点名项） |
| 7 | executor_named | 未过 | 执行主/替补落名，与四评者零重叠 | 主席点名（盲评落名后） | 开跑前 |
| 8 | output_ledger_ready | 未过 | 48行空账模板ready，缺开跑当刻账头（哈希/模型/快照/种子哈希） | 执行席开跑当刻 | 开跑当日 |
| 9 | stop_rules_armed | 未过 | 停跑规则校验25/25已备，缺执行席签认装配记录 | 执行席签认 | 开跑当日 |

## 关键路径（按序不跳步）
1. 先补 revise_first 两点名项：盲评四席落名（门4）→ 执行席落名（门7）；预算呈掌舵人确认（门6）。
2. 数据源链生产读回+三锁推进+主席验收（门1）；降级二选一写死（门3）。
3. 指挥官改判 run_trial 落槽（门5）。
4. 开跑当日三件：模型锁定（门2）、账头填齐（门8）、停跑签认（门9）；主席亲跑双闸 ready 才发开跑令。

边界：只读核未跑trial未花预算未定版未接生产；sellable=0、charging=false、三锁0/19不变。不自销账，待主席验收。
