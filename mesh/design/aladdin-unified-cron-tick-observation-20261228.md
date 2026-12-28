# aladdin 统一 cron tick 观察（2026-12-28 22:05 CST，只读核）

判定：**不过（待补）**——统一单 cron 落仓约 5.4 小时，自动 tick 运行 **0 次**；未手动 dispatch 冒充自动，真数不翻。

## 实数（gh API 只读亲核，2026-12-28T14:05Z）

- workflow：`aladdin-collect`（id 471302427，state=active），2026-12-28T08:43:11Z 创建（北京 16:43），唯一 schedule `13 * * * *`（UTC 每小时 :13），文件在默认分支 main，blob `08785145`。
- 运行记录：`actions/workflows/aladdin-collect.yml/runs` total_count=**0**。
- 应到 tick（创建后、观察前）：09:13 / 10:13 / 11:13 / 12:13 / 13:13 UTC 共 **5 个**，全部无运行；14:13 UTC tick 观察时未到。
- 对照组：全仓 schedule 事件最近一次为旧 `aladdin-adsb` 2026-12-28T06:09:21Z success（旧 workflow 删除前）；其后 brain-backup / brain-singularity 等 schedule 亦无新运行记录出现在最近 15 条 schedule 列表中——不排除 GitHub schedule 整体迟到/排队（历史实测迟到数小时，workflow 注释已载），但 5 个 tick 全缺席不能称自动已通。
- 数据湖侧证：`aladdin-data` 最新提交 `e4ae3e4eb` adsb sample 2026-12-28T06:10:03Z（旧 cron 产物）；统一 cron 落仓后无 adsb/harvest 新提交，采集自 06:10Z 起停摆约 8 小时，与 0 运行互证。

## 边界

- 本核只读：未 workflow_dispatch、未改 workflow、未碰 secrets 值。
- 根因未证实：GitHub schedule 迟到/新 workflow 首跑延迟、schedule 需默认分支活跃等均可能，不猜、不垫数。
- sellable=0、charging=false、三锁 0/19 不变；采集停摆不等于数据源失效，湖内旧数据照旧。

## 下一步（谁动）

1. 继续观察 14:13 / 15:13 UTC 两 tick：出现 schedule 运行且 gate/adsb 结论可读，才称自动 tick 首通。
2. 若再缺 2 tick，请指挥官裁：查 GitHub Actions schedule 启用态/仓库活跃度，或按一主一备一哨提前 CF 主触发前置（CF 主触发前置未齐，见 timer-stability 对照件）。
3. 手动 dispatch 只作故障隔离手段，须指挥官明令，且运行记录 event=workflow_dispatch 不得计入自动 tick 证据。
