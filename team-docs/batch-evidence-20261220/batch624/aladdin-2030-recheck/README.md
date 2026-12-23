# 阿拉丁 20:30 复查（batch624）

时刻：2026-12-20 20:04 CST 实跑（20:30 判定点未到）
判定：**pending_grace——20:00 档未跳，宽限至 20:30，不判死不双点**；复查器备过，测试 6/6（batch593 回归 4/4 不破），凭证扫描 0。

## 一手实数（gw 总线 aladdin__aladdin_health，20:02–20:04 两探一致）
- engine aladdin v0.6-9D；points 30,135；events 853；snapshots 2,288；sources_active 30；baselines 352
- last_run 2026-12-19T17:57:30Z = 北京 12-20 01:57；write_budget day=2026-12-20 writes=0，未熔
- 与 batch549 19:05 / batch593 19:38 逐字对平：今日引擎零写入，20:00 档尚未点火。

## Actions 一手回读（gh CLI，补 batch593 欠账）
- aladdin-daily 近 10 run：今日仅 00:05:40Z workflow_dispatch 一轮 cancelled（50557339620，北京 08:05）；20:00 档（12:00Z）至今无新 run。
- 历史 schedule 延迟基线（重要）：12-19 schedule run 创建 16:44Z、12-18 17:30Z——cron 12:00Z 档实跑延迟 +4.7h/+5.5h；00:00Z 档亦见 04:31Z/04:39Z。**schedule 延迟数小时是常态，20:30 未跳只触发手工保档，不判 schedule 死。**
- aladdin-adsb：最近 schedule run 2026-12-19T23:50Z（北京今日 07:50）success，此后小时档无新 run（与 fork Actions 16:38 才启用 + schedule 延迟口径一致，待明日增量对平）。
- workflow 实读：cron `0 0,12 * * *` UTC = 北京 08:00/20:00，workflow_dispatch 全量，push heartbeat 单源快验。

## 复查器 recheck_2030.py（承 batch593 判定树 + 宽限线）
20:30 后一条命令收口：`python3 recheck_2030.py`
- pass：last_run ≥ 北京 20:00 且 writes>0 → 自点火销账。
- pending_grace：20:00–20:30 未跳 → 等，不双点（20:04 实跑即此，snapshot-live.json）。
- fail_manual：≥20:30 仍未跳 → 一次性手工保档（workflow_dispatch 先查后点，30 分钟不重复防双点；schedule 晚到与手工轮靠引擎幂等/写预算兜底）。
- pending：last_run 跳了 writes=0 → 待补复查。
- fixture 六路断言全过（pending/grace×2/fail_manual/pass/pending）。

## 待补
- 20:30 主会话/夜班实跑复查器定终判；fail_manual 则手工保档一轮并记录 run 号，次日 08:00 档再验 schedule。
- adsb 小时档恢复与 points 增量明日对平；D1 写预算 writes=0，全量点火在 70k 预警内。
- 未手工点火、未改 workflow、未接生产新通道。
