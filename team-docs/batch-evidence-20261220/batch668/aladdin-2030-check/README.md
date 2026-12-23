# 阿拉丁 20:30 复查 v2（batch668）

时刻：2026-12-20 20:22–20:24 CST 一手实查
判定：**in_flight——20:00 档已点火在跑，禁手工双点**；复查器 v2 测试 7/7，凭证扫描见下。

## 一手实数
- gw 总线 aladdin__aladdin_health（20:22:35）：points 30,135；last_run 2026-12-19T17:57:30Z（北京 12-20 01:57）；write_budget writes=0。与 batch549/593/624 逐字对平。
- Actions（gh -R gonghailink/Second-Brain，20:23）：aladdin-daily 最新 run **50622815024**，event=workflow_dispatch，created 2026-12-20T12:05:40Z（北京 20:05:40），status in_progress，harvest step 自 20:05:49 在跑。
- 历史基线三轮：50512831184 schedule 16:44:43Z→17:57:37Z（72.9min）；50485215257 dispatch 12:05:40Z→13:18:38Z（73.0min）；50443706347 schedule 04:31:14Z→05:44:07Z（72.9min）。last_run 01:57 与首轮 updatedAt 17:57:37Z 对平——**last_run 在 run 完成时才跳**。
- 推论：本档 ETA ~21:18 CST 完成，届时 last_run 跳、writes>0、points 增，方判 pass 销账。
- adsb 最新仍 2026-12-19T23:50:59Z schedule success（北京今日 07:50），小时档未恢复，与 batch624 口径一致，明日对平。

## 修正 batch624 判定树的洞
旧树只看 health：20:30 last_run 未跳即 fail_manual 手工保档——但本档 run 20:05 已在跑，照旧树执行会在 20:30 误触发第二次 dispatch 双点。v2 先查 Actions 本档 in-flight run（created ≥ 19:50 且 status 在跑/排队），有则判 in_flight 等完成；无在跑 run 时才走 grace/fail_manual。旧档在跑 run 不冒充本档（单测守）。

## 复查器 check_2030_v2.py（3,776B，测试 2,157B 7/7）
`python3 check_2030_v2.py` 一条命令：health（gw 总线）+ Actions（gh）双源判定，输出 verdict/msg/now_cst/last_run/writes/points。20:24:35 实跑 in_flight（snapshot-live.json）。

## 待补
- ~21:18 后复跑 v2 定终判：pass 则销账记 writes/points 增量；若 run 失败/超时（>100min 未完）再查日志，不盲重点火。
- dispatch 20:05:40 的触发方未核（schedule 档 12:00Z 未见 run，本轮为 workflow_dispatch；12-19 同为 12:05:40 dispatch，疑外部定时 dispatch，待六弟/主会话对账，不冒充 schedule 自点火）。
- adsb 小时档恢复明日对平。未手工点火、未改 workflow。
