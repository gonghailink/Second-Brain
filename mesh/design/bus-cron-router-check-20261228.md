# 总线 cron 路由一条线核查（2026-12-28，S5t）

掌舵人回忆属实：总线里单独设计了一条 cron 路由，当时设计就是一条线搞定全部定时。

## 设计现状（亲查 gw 代码，本地头 6f371aeb，生产 bundle 仍 12-27 bd6775d7）

- 自家补丁 C4（2026-11-12）：Proxy Worker 挂一个 CF cron 触发器每分钟唤醒 → `packages/proxy/src/runtime/cron-router.ts` 查 D1 `cron_jobs`（enabled=1、UTC 五段表达式）→ `last_fired_minute` 抢占防重复点火 → HTTP 扇出目标 URL → 结果写 `cron_run_logs` + 回写 last_status。任务行由 Admin `/api/admin/cron-jobs` 维护。`workers.ts` scheduled 同时跑 stall-referee 裁判。
- 一条线搞定的含义：全站只占 1 个 CF trigger（免费档全账号 5 个），无限任务行在表里分轮次，加任务=加一行不加触发器。这正是数据源三轮要的主闹钟形态，S5h 推荐与原设计同构，不是新发明。
- 已封面：表达式 fail-closed（坏表达式永不点火）、headers/body 存储面有界、method 白名单、URL 禁嵌凭证、响应体不缓冲、30s 超时、每 tick 扇出上限 20。

## 能否承接数据源三轮点火：能，带四缺口

三轮 = daily（北京 08:00/20:00，25 源）、adsb（每小时 :13，1 源）、weekly GBA（周一 08:17，5 腿）。UTC 表达式：daily `0 0,12 * * *`、adsb `13 * * * *`、weekly `17 0 * * 1`，cron-router 原生支持。

1. **触发器配置不在仓**：`wrangler.jsonc` 无 `triggers.crons`，生产每分钟 tick 是否真在跑未亲核（S5h 已标）。落地前查 CF dashboard/cron_run_logs 新鲜度，并把 triggers 入仓防部署冲掉（SITES_HOST 教训）。
2. **扇出上限 20/ tick**：daily 25 源同分钟逐源点火超上限。解法三选一：源错峰分钟、抬上限（子请求 50/次免费档内）、或阿拉丁加一轮一包 batch ingest 端点一 job 搞定（S5k 省额度设计同向，推荐）。
3. **harvest 不在 HTTP 面**：cron-router 只发 HTTP，采集脚本 harvest+私仓 commit 在 GitHub。两条路：点火目标打 GitHub workflow_dispatch API（PAT 进 headers_json，凭证落 D1 须评估）让 GH 干重活、cron 只当准时闹钟；或阿拉丁服务加 harvest 端点直采。推荐前者过渡、后者终局。
4. **无 round_id 模板**：body_json 静态，点火不带批次号。须加占位符替换（round_id 按计划节拍生成、迟到标 late）或目标端按节拍自算；幂等键 (round_id, source) 在 ingest 侧。失败无重试（抢占先于派发），靠 GitHub 兜底对账补采标 late，正是一主一备一哨分工。

## 判定

过·带缺口施工：一条线设计成立且已在总线，不用新造定时系统；补触发器入仓+亲核 tick、batch 端点或错峰、round_id 注入三件，即可承接三轮。GBA 16:00 首轮复查前 weekly 不动。sellable=0 不变。
