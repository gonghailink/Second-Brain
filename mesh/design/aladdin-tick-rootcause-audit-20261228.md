# aladdin tick 根因只读核（S5夜线·2026-12-28 22:33 CST）

判定：**不过/待补**——schedule 启用态正常，根因不在 aladdin 单件；全仓 schedule 今日集体缺席，疑 GitHub schedule 侧迟到/停摆，未证实不猜死。未手动 dispatch（手动不计自动证据）。

## 亲核实数（gh API 只读，22:33–22:36 CST）
- `aladdin-collect` workflow id 471302427，state=**active**（非 disabled），路径 `.github/workflows/aladdin-collect.yml` 在默认分支 main。
- 文件 cron 唯一一条 `13 * * * *`（UTC 每小时 :13），2026-12-28T08:43:06Z 落仓（b51e21e67，CMD006 统一单 cron）。
- 该 workflow 运行 total_count=**0**：应到 tick 09:13–14:13 UTC 共 6 个全缺席（17:13–22:13 CST）。
- 全仓 schedule 最近运行停在 2026-12-28T06:09:21Z 旧 aladdin-adsb；其后无任何 schedule 新记录。
- 对照组同缺席：CI macOS auto-retry 今日 schedule 应到 08:23Z、11:41Z 两 tick 亦无 schedule 运行（最近 schedule 运行 12-27T17:29Z）；brain-backup（21:30Z）、brain-singularity（20:30Z）今日 tick 尚未到点，不作对照。
- 仓本身活：main 头 62b916e08（14:33Z），push/CI 运行正常——不是仓停用、不是 Actions 整体关停。
- 数据湖互证：aladdin-data 头 e4ae3e4eb 停 06:10:03Z，停摆约 8.4 小时。

## 根因分层
1. 已排除：workflow 被禁用（state=active）、cron 写法缺失（:13 在位）、文件不在默认分支、仓/Actions 停用。
2. 未排除且最像：GitHub schedule 队列迟到/丢弃（新 workflow 首个 schedule 本就可能迟到数小时；且对照组同日同缺席，指向平台侧而非单件配置）。
3. 不能只读证实：GitHub 侧 schedule 内部队列状态无 API 可查；不冒充已定位到平台故障。

## 下一步（具名谁动）
- 继续观察 23:13、00:13 CST 两 tick；任一 schedule 运行出现即称自动首通并记录迟到量。
- 再缺 2 tick（累计 8）：请指挥官裁——查 GitHub Actions 设置页 schedule 启用态（网页席）或提前 CF 主触发（一主一备一哨，CF 为主本是图纸口径）。
- 手动 dispatch 须指挥官明令，且不计自动证据；本核未 dispatch。
- 硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118 未翻。不自销账，待主席验收。
