# 槽位表实时回填纪律落地

判定：**纪律层样机过**（测试 13/13 + batch381 回归 12/12，本席实跑）；
**现行槽位表本身判不过**——起表 25 处缺口未回填，如实列账不洗白，
主会话逐槽补实数后审计转过，才可作补位哨判定正本。

## 病根（batch381 起表实证）

batch381 把槽位表/储备队列文件建好了，但起表是种子快照：
S1–S6 `started_at=null`、`output_path=「见各线交付回报（主会话回填）」`占位、
`last_artifact_at=null`、events 只有 trial_start 一条、S7 空槽无 `emptied_at`。
表不实时回填，补位哨读它判定就是读过期表，压缩醒来还会按旧表重复派——
跟没表一样。`audit-report.json`（4,262B）一手审计：占用 6/7，
缺口 **25**（running_missing 18 + running_without_assign_event 6 +
empty_without_emptied_at 1），判定**不过**。

## 纪律（写进代码，不靠记性）

1. **派单即回填** `backfill_assign`：同一轮落表，output_path 占位
   （见各线/待回填/{batch}/{gen}/待补/null）拒派，{batch} 必须先展开。
2. **交付即回填+同一轮补位** `complete_and_refill`：落实物五字段后立刻
   同槽派下一单，`refill_delay_seconds=0` 记账；无下一单必须记
   `refill_pending`+理由（校验在落账前，拒收不产生半截交付），
   空槽时钟照走，>120s 判卡死（承 batch381 一个补位周期）。
3. **只补空不改实** `backfill_running`：只填 null/占位，已有实数冲突拒收，
   防事后改 started_at 洗白空槽分钟；起表缺 assign 事件的补记
   `backfill_assign` 事件，不伪造 assign 时刻。
4. **审计闸** `audit_table`：running 缺实数/占位、无 assign 事件、
   empty 无 emptied_at、deliver 缺实物字段、updated_at 超 120s 未回填
   逐项列缺口判不过，缺真值不填零。
5. **对账** `reconcile_deliveries`：外部交付回报 vs 表内 deliver 事件，
   回报有表无=未回填缺口逐件列。
6. **补位延迟账** `refill_delays`：事件链算交付→再派延迟，>120s 列违规，
   仍空槽单列——18:44 判定三数（产出/回话/空槽分钟）的数据源。
7. **落盘闸** `save_backfilled`：审计不过拒写正本，原子写承 batch381。

## 实物

- `backfill.py` 10,281B sha256 `057b4c4f…dd46`（import batch381 真器官不重写）
- `test_backfill.py` 7,162B 测试 **13/13 过**（含种子表真审计 25 缺口、
  占位拒派、只补空不改实、同一轮补位零延迟、pending 理由+空槽时钟、
  延迟违规 300s 实测、对账未回填、过期表、落盘闸拒种子表）
- `audit-report.json` 4,262B sha256 `ea52f3d3…e933`（`python3 backfill.py` 实跑生成）
- batch381 回归 12/12 不破（本席实跑）

首跑抓两处真 bug 当场修：无 pending 理由校验原在交付落账后（拒收留半截
空槽）→前置校验；审计 assign 事件集漏 `backfill_assign`→并入。

## 主会话接线协议（待补，如实）

- 每派一线 `backfill_assign`、每收一线 `complete_and_refill` 同一轮执行，
  槽位表为判定正本；压缩醒来先读表+审计再干别的。
- 现行种子表 S1–S6 逐槽 `backfill_running` 补 started_at/output_path 实数
  （或随各线交付自然换代消解），S7 补位派单即消解；审计转过前
  补位哨不得只读本表判定（双信号照旧）。
- 六弟席同纪律同步（发信带哈希对版属主会话）；Skill/大脑文本升 7+1
  待 18:44 判定后改版四步，embedding 仍 DEGRADED 阻断大脑写入。
- 未部署未接生产总线；钱/处罚永不 AI 终裁。
