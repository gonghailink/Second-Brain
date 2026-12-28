# 定时稳定性对比核查（S5h，2026-12-28）

问题（掌舵人）：定时的用脚本还是用 GitHub 官方功能？哪个最稳定？

## 一句话结论

**最稳的是 Cloudflare Cron Triggers 挂总线 gw Worker 当唯一总闹钟**——它本来就住在总线里，准时到分钟级、不吃本地机器死活、不吃 GitHub 排队。GitHub Actions schedule 官方明说高负载可延迟、可丢弃，本仓实测延迟 3 小时 40 分到 5 小时 41 分，只能当后备。本地脚本 cron 准时但机器一轮换/停摆就全停，只能当哨兵兜底，不能当主闹钟。

## 三路对比

| 维度 | GitHub Actions schedule（现役） | Cloudflare Cron Triggers（gw Worker） | 本地脚本 cron（hooks/哨兵） |
|---|---|---|---|
| 准时性 | 差。官方文档明说高负载（尤其整点）可延迟、排队任务可被丢弃；最短间隔 5 分钟。本仓实测：brain-singularity 2026-12-28 约迟 3h40m，aladdin-daily 2026-12-27 约迟 3h49m 与 5h41m；GBA 首窗 2026-12-28 08:00 未跑（16:00 复查欠账） | 好。分钟级触发，抖动秒级；UTC 五段表达式。改触发器传播最长约 15 分钟，传播期可能漏跑——改完等一刻钟再算数 | 机器活着时最准（秒级）；机器轮换/停摆时整段消失，2026-12-10 实证整席停摆 39 分钟监听哨兵同停 |
| 可靠性 | 丢弃无痕：被丢的 run 不进 Actions 列表、无失败通知，只能靠外部对账发现。公开仓 60 天无活动自动禁用（本仓私仓不适用此条） | 失败无自动重试，下一班次才再跑；Cron Events 只留最近 100 次，须自己落账（gw cron-router 已写 cron_run_logs，够用） | 单点：本机进程/平台轮换/额度停摆任一发生即全停；无外部托管 |
| 免费额度 | 私仓 Actions 分钟数计入账号免费额度（须与 CI 等预算一起算，掌舵人 2026-12-20 已令按总额度治理）；串行逐源 curl 单轮可达约 70 分钟 harvest window，吃分钟数 | 免费档全账号 5 个 Cron Trigger、10ms CPU/次（等网络不算 CPU，派发型任务够用）、50 子请求/次、墙钟 15 分钟/次。总闹钟只占 1 个 trigger，内部分轮次，不超额 | 零云额度，但吃本机与 token；哨兵轮询本身有唤醒成本 |
| 与总线融合 | 差。仓外触发，批次号/时间窗/偏差账都要回写总线，多一跳多一处对账；现役三 workflow 各自串行逐源 curl，无共同时间窗/批次键（S5b 实核） | 最好。gw 已有 cron-router（自家补丁 C4）：每分钟 tick 查 D1 cron_jobs、last_fired_minute 抢占防重复点火、扇出调用、结果落 cron_run_logs。源账/判定器/供数口都在总线，闹钟同住一处，round_id 同刻生成同刻落账 | 中。脚本能调总线 API，但钥匙与状态在本机，离线自治时本机不在场即断 |
| 现役状态 | 三定时器在跑：aladdin-daily 北京 08:00/20:00、aladdin-adsb 每小时 :13、aladdin-weekly 周一北京 08:17（已错峰） | scheduled 处理器与 cron-router 代码在仓（packages/proxy/src/runtime/cron-router.ts + workers.ts）；**但 wrangler.jsonc 里没有 triggers.crons 配置**——生产触发器是否在 dashboard 侧配置、每分钟 tick 是否真在跑，未亲核，属待补 | hooks 哨兵/看守在跑，属本机自治层 |

## 推荐方案：一主一备一哨

1. **主闹钟 = CF Cron Trigger 一个**（gw Worker，`* * * * *` 每分钟 tick，复用现有 cron-router）。三定时器合并成总线内三组轮次任务（每日轮/每小时轮/每周轮），到点统一发 round_id、同一时间窗同时采集、偏差清单自动落账。只占免费档 5 个 trigger 中的 1 个。
2. **后备 = GitHub Actions schedule 保留一档低频对账**（如每日一跑查偏差账：应到轮次 vs 实到轮次，缺轮补采并标 late/manual，不冒充准时）。不再承担主采集点火，延迟数小时也可接受。
3. **哨兵 = 本地脚本只看不采**：盯总线 cron_run_logs 新鲜度，超时敲主席/指挥官，不直接点火采集，避免双主闹钟打架。
4. 幂等键 `(round_id, source)` 上生产后，任何一路补跑都不会重复入仓，三路才敢叠。

## 落地前待核（不垫数）

- 生产 gw Worker 是否已配 Cron Trigger、tick 是否真在跑：查 CF dashboard / cron_run_logs 最近行，未核前不称已上线。
- wrangler.jsonc 补 `triggers.crons` 入仓，避免 dashboard 配置被部署冲掉（同 SITES_HOST 教训：配置须住仓里）。
- 免费档 10ms CPU：cron-router 查表+扇出以等网络为主，理论够用，须实测一轮 tick 的 CPU 与子请求数（扇出上限现为每 tick 20 个任务，采集轮次扇出源数超 20 时分 tick 或直调阿拉丁批量口）。
- GBA 自动首轮证据等 2026-12-28 16:00 复查；合并施工不取消现役三定时器，先影子对账一轮再切主。

## 出处

- GitHub 官方：schedule 高负载可延迟、排队可丢弃（docs.github.com troubleshooting workflows）；本仓实测延迟见 S5b 报告 collection-sync-mechanism-20261228.md。
- Cloudflare 官方 limits：免费档 5 trigger/账号、10ms CPU、50 子请求、墙钟 15 分钟（developers.cloudflare.com/workers/platform/limits，2026-12-22 更新）。
- gw cron-router 代码亲核：packages/proxy/src/runtime/cron-router.ts（MAX_DISPATCHES_PER_TICK=20、last_fired_minute 抢占、cron_run_logs 落账）；wrangler.jsonc 无 triggers 段亲核。
- 现役三 workflow cron 表达式亲核 .github/workflows/aladdin-{daily,adsb,weekly}.yml。
- 本地停摆实证：2026-12-10 整席停摆 39 分钟（AGENTS.md 醒来补捞条）。
- sellable=0、charging=false 不变；本报告只核查推荐，未改任何定时器、未部署。
