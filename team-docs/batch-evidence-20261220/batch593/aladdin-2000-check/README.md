# 阿拉丁 20:00 自点火核查（batch593）

备战时刻：2026-12-20 19:38 CST（判定点 20:00，未到不提前判）
判定：**终判器备过 / 自点火待 20:00 实跑**，测试 4/4，凭证扫描 0。

## 19:38 一手实数（gw 总线 aladdin__aladdin_health HTTP200）
- engine aladdin v0.6-9D；points 30,135；events 853；snapshots 2,288；sources_active 30；baselines 352
- last_run 2026-12-19T17:57:30Z = 北京 12-20 01:57；write_budget day=2026-12-20 writes=0，warn70k/fuse90k 未熔
- 与 batch549 19:05 探针逐字对平：19:05–19:38 引擎零写入，今日未点火状态不变。

## 触发器一手核（本地仓 workflow 实读）
- aladdin-daily：cron `0 0,12 * * *` UTC = 北京 08:00/20:00；schedule/dispatch 全量（harvest+ingest），push heartbeat 只跑 ingest 快验单源。
- aladdin-adsb：cron `13 * * * *` 每小时采样回 aladdin-data 私仓，引擎日聚合。
- 今日 08:00 档在 fork Actions 启用（16:38）之前错过，非故障；20:00 档是启用后第一个 daily schedule 档，自点火成败在此一验。
- Actions runs 一手回读仍欠（gw 无 actions 工具，github__actions_list 未知工具实测）；CI 首跑绿、adsb 17:13/18:13/19:13 三轮是否真跑，均为转述/待补，不冒充。

## 终判器 check_2000.py（2,135B，测试 907B 4/4）
20:00 后主会话一条命令收口：`python3 check_2000.py`
- pass：last_run ≥ 北京 20:00 且 writes>0 → trigger 自点火成立，销账。
- fail：last_run 不动 → trigger 未挂实，一次性手工保档（workflow_dispatch 或 heartbeat push 二选一；先查 last_run 再点，点后 30 分钟不重复，防双点），不盲挂新 cron。
- pending：未到点，或 last_run 跳了 writes 仍 0，待补复查。
- fixture 四路断言全过（pending/pass/fail/pending）；19:38 实跑 pending 与实数对平。

## 待补
- 20:00 后实跑终判（归主会话/夜班）；fail 则手工保档并查 schedule 是否真挂（fork schedule 需默认分支+启用后首档，GitHub 偶有延迟，20:30 前不判死）。
- adsb 新节律明日查 points 增量对平；Actions runs 官方页回读欠账不变。
- D1 写预算 writes=0，全量点火写量在 70k 预警内，无需节流。
