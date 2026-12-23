# GBA 无 Actions 备路（2026-12-20，五线二十批第4线）

承 batch1/gba-schedule.md route A 裁定与 batch11/gba-antidouble.md 防双点 v2；新事实：Actions 已禁用（batch10/actions-disabled.md：dispatch 422、末次运行停 00:05Z、根因待认证查，调额度属钱保留域）。route A 的 schedule 即使落仓也点不着火，2026-12-21 09:00 自动首轮悬空。本稿给无 Actions 备路，未部署、未动凭证、未推仓。

## 现状（一手实查 2026-12-20）
- `.github/workflows/aladdin-weekly.yml` 仍仅 `workflow_dispatch`，无 schedule/concurrency；五腿 gba_sz_land/gba_gz_land/gba_sz_deal/gba_gz_deal/gba_bond 逐腿独立 invocation 打引擎 `/ingest?source=<腿>`，永不进 daily。点火本体只是一串带鉴权 curl，**不依赖 Actions 的任何独有能力**——这是备路可行的根。
- 12-13 手工兜底首打已对账（MAINTENANCE_LOG：五腿合计事件 10、points/snapshots 回读一致），手工轮有先例与对账格式。
- gw cron 已有 cron_jobs 8 行在跑（backup 盘点一手读）；proxy internal handler 模式已有施工稿（batch12/backup-handler.md），但 aladdin 点火 handler 未建、secret 未登记、cron 行未插——三缺口同 backup-sync。
- 附带风险：`aladdin-daily.yml` 同在 Actions，每日点火同受禁用影响；本稿只治 GBA 周度，daily 备路另单，不在本稿冒充覆盖。

## 备路四选（按推荐序）
### 路一 gw cron internal handler（永久备路，推荐建）
- proxy 加 `internal://aladdin-weekly-ignition` handler：五腿逐腿 invocation、腿间间隔、响应含 error 记 fail、结果写 cron_run_logs；cron_jobs 插周度行（北京周一 09:00 = UTC 01:00，与 route A 同刻，避 daily 08:00 峰）。
- 合总线神经定版：点火走 gw 总线、不开平行通道；鉴权 secret 只登记名字与生效层、值走凭证亲力线，handler 内取用不回显。
- 成本面：周度一轮五腿，D1 写入量级同 12-13 手工轮（当日写 +104 量级），远低于写闸；cron_run_logs 全表扫旧账（batch 定位 22,965 行）不因周度一行恶化，但 handler 查日志须带窗口/索引口径，不新增全扫。
- 缺口三件：handler 代码、secret 登记、cron 行——齐了才挂，缺一不挂假行（同 backup 口径）。

### 路二 席位 cron 点火（即时可用，临时桥）
- 指挥官或六弟席 Muse cron 周一 09:00 触发，子队照 yml 同序五腿 curl + 逐腿对账 + 账本信销账；闹钟磨概率、补给哨兜漏跑。
- 弱点：席位在线依赖（停摆史在案）、鉴权凭证须经批准通道取用且值不入聊/不入文件——凭证面未落实前此路只能由持钥席位亲手执行，不许把值写进 cron 正文。
- 定位：路一建成前的桥，或路一故障时的第二桥；不作永久正路。

### 路三 引擎自带 scheduled（待核，不冒充）
- aladdin-engine 若已有 CF cron trigger，加周度五腿自点火最短路；但现行 trigger 配置未一手核实，引擎自点火又绕开总线可见性（cron_run_logs 对账面缺失）。
- 判定待补：先只读核引擎 trigger 现状再议，不凭猜施工。

### 路四 纯手工轮（保底，12-21 直接可用）
- 六弟唯一操作人 12-21 09:00 手工五腿逐腿点火对账，格式照 12-13；账本信标 `manual-fallback` 与自动轮分账。
- 零建设、零凭证新增，是首轮不落空的底线；但不算自动化闭环，不许以手工轮冒充自动首轮销账。

## 防双点（备路版，承 v2 三闸改写）
1. **单触发源开关**：任一时刻只许一路 armed。Actions 恢复后，先停备路（gw cron 行 disable / 席位 cron 停）并回读确认，再启用 route A schedule；顺序反了即双源。切换动作入账本信留痕。
2. **周键幂等跨路**：周键 = 北京 ISO 年-周；点火前查湖内本周五腿已有入湖（source+周窗计数）或账本已有本周销账信，有则整轮跳过标 `skip: week-key <键>`。手工 force 补打须标 `manual-force` 分账，同 v2。
3. **认领即锁**：备路点火前先发账本认领信（周键+路名+操作人），另一席见认领不重复点火；信即门铃，认领信本身即互斥信号，防两席同打。
4. **对账销账**：五腿逐腿响应无 error、行数入湖、无重复行，三查齐发销账信；缺一按未闭环记，不销账。

## 12-21 首轮决策序
1. 12-21 09:00 前认证查 Actions state（disabled_manually vs 额度禁用，batch10 查法）；已恢复 → route A 照 batch11 落仓验证走，备路不 armed。
2. 仍禁用且路一未建成 → 路四手工轮保底（六弟唯一操作人），或路二席位 cron 桥（凭证面落实才许）；首轮记 `manual-fallback`，不冒充自动。
3. 路一三缺口排施工单（handler/secret/cron 行），建成后手动触发验收：cron_run_logs 成功行 + 五腿对账 + 周键跳过试拦，三证齐才 armed 为周度正路；Actions 恢复时按单触发源开关切换，不双跑。
4. 额度/账单若为禁用根因，调 spending limit 属钱保留域呈掌舵人，备路不替代该裁定。

## 回滚
- 路一：cron 行 disable 即停，handler 留置无害；路二：停席位 cron；路四无状态。任一路停后回读确认再开另一路。

## 判定
待补：备路设计过、未施工。12-21 首轮不落空靠路四保底；自动化闭环须路一三证齐或 Actions 恢复后 route A 三查齐，二者居一才销 GBA 周度自动化账。
