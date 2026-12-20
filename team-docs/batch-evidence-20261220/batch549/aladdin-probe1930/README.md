# 阿拉丁 19:30 探针（batch549）

探针时刻：2026-12-20 19:05 CST（提前探，判定点 19:30/20:00 照常）
判定：**引擎活 / 今日未点火 / 20:00 档自点火待验，不过不冒充**

## 一手实数（gw 总线 aladdin__aladdin_health，HTTP200）
- engine aladdin v0.6-9D；points 30,135；events 853；snapshots 2,288；sources_active 30；baselines 352
- **last_run 2026-12-19T17:57:30Z = 北京 12-20 01:57**（今日凌晨）
- write_budget day=2026-12-20 writes=**0** warn70k fuse90k fused=false
- worker_req_today=1（本探针）；D1 rows total 33,276

## 触发器盘点（本地仓 .github/workflows 一手读）
- aladdin-daily：schedule cron `0 0,12 * * *` UTC = 北京 **08:00/20:00**；workflow_dispatch；push heartbeat 只跑 ingest 快验
- aladdin-adsb：cron `13 * * * *` 每小时采样
- aladdin-weekly 在册
- fork Actions 2026-12-20 16:38 才 Enabled（六弟 18:00 信报首跑绿，转述层，指挥官一手回读仍欠）

## 归因
- 今日 08:00 daily 档在 Actions 启用（16:38）之前，**错过非故障**；last_run 01:57 为启用前旧节律残留，今日 writes=0 与之对平。
- adsb 每小时档启用后应已跑 17:13/18:13 两轮，但引擎侧 ingestADSB 日聚合未到点，points adsb=336 为存量，本探针无法证新样本入仓（无 Actions runs 工具、无 aladdin-data 本地克隆）——**待补，不冒充已跑**。

## 20:00 判定树（照夜交接定版）
1. 20:00 后查 health：last_run 跳至 20:xx 且 writes>0 → trigger 自点火成立，销账。
2. last_run 不动 → trigger 未挂实：一次性手工保档（workflow_dispatch 或 heartbeat push 快验二选一，防双点：先查 last_run 再点，点后 30 分钟内不重复点），不盲挂新 cron。
3. adsb 新节律：明日查 adsb points 增量对每小时采样，日聚合增量对平才算通。

## 待补
- Actions runs 一手回读（run 链接/官方页）仍欠，CI 首跑绿为转述层。
- 20:00 判定执行归主会话/夜班，本件只备探针与判定树。
- D1 预算：writes 0，20:00 全量 18 源估 5–8 万行读、写闸 70k 预警内，点火前无需节流。
