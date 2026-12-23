# 采集引擎五 · 运营面样机（五线四十批第4线，2026-12-20）

承 collect1（登记/档键/写闸）+ collect2（质检/隔离/修订）+ collect3（调度/健康/目录卡）
+ collect4（对账/适配/修值/自点火/检查点），import Collect4 真器官串联不重写，补运营层。

## 本层能力
- **SLO 看板** `slo_board`：逐源新鲜度 fresh/stale/never、逾期倍数、健康判定、未复核隔离数；
  汇总判定——stale 或健康不过 = 不过，never 未首跑或健康样本不足 = 待补（不冒充故障），全 fresh 且健康过 = 过。
- **事件队列** `scan_incidents/claim/resolve/watchdog`：stale、never 逾期、隔离积压（≥3 样机值）、
  健康不过自动开案，同源同类未结案去重；认领锁、人工终裁（AI 拒绝）、结案须证据（只存哈希、
  密钥形态拒绝）、SLA（critical 4h/high 12h/medium 24h 样机值）超时只报一次。
- **跑批记账** `run_and_record`：包 collect4 `run_adapted`，运行账只记状态/写入/隔离/拒绝计数与哈希，
  值不入账；失败源自动开 run_failed 案。
- **覆盖盘点** `coverage`：按合法门/启停/目录卡计数；十七类 category 空位计数判待补，不编类名。
- **恢复计划** `recovery_plan`：到期源（never 优先）+ 逐源补采计划，总量上限防补采风暴，只出计划不真跑。
- **预算守卫** `budget_guard`：collect4 按源 D1 估算 + 当日已写 + 写闸（warn 降待补、fuse 不过）合并判定。
- **检查点/审计**：包 Collect4 全状态 + 本层事件/运行账，包哈希篡改拒恢复、审计链断拒恢复；
  排水本层+核心层确定性 event_id、游标增量幂等。

## 判定与待补
样机过（12/12，collect4 回归 12/12 不破）。待补：真源 fetcher 与 25 源期望清单真名对账（须一手来源）、
十七类正本表对齐、隔离积压/SLA 阈值真数据校准、事件通知通道与值班表、watchdog/扫描 cron 挂载、
D1 化前按源实测读写预算、检查点落盘节律与保留期。未部署、未接生产总线、不写 D1、不挂 cron。
