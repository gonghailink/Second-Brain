# 三合一定时器冲突审计（2026-12-28，slot S5j）

承掌舵人 2026-12-28 11:40 令「刚才的三合一定时器要注意，看看是否有冲突」。
亲核 origin/main 三 workflow 原文（aladdin-daily / aladdin-adsb / aladdin-weekly），逐项判定。
本审计只判定与给解法，未改任何现役定时器。

## 一句话结论

**有冲突，但全可解；最大冲突不在 cron 时刻，在私仓 commit 竞态与 concurrency 分组。**
合并施工必须带下面 8 项解法，缺一项不切换。

## 逐项判定

### 1. cron 时刻重叠 —— 有重叠窗口，无硬冲突
- daily：`0 0,12 * * *`（北京 08:00/20:00）；adsb：`13 * * * *`（每小时 :13）；weekly：`17 0 * * 1`（周一北京 08:17）。
- 周一 08:00 daily harvest 窗约 70 分钟，期间 08:13 adsb、08:17 weekly 必落入窗内——**现在三文件时就已经重叠**，不是合并才产生。
- GitHub schedule 实测延迟 3h40m–5h41m，实际触发时刻不可预测，重叠是常态不是例外。
- 解法：合并后路由 job 按 `github.event.schedule` 判轮次，三条 cron 原样保留；round_id 按计划节拍生成、迟到标 late。时刻本身不改（改时刻=改采集节拍，另案）。

### 2. concurrency 分组 —— 真冲突，合并最大隐藏坑
- 现役只有 weekly 有 concurrency（`aladdin-weekly-single-ignition`，cancel=false）；daily/adsb 无。
- 若合并后用全局一组：每小时 adsb 会排队等 daily 约 70 分钟 harvest 窗，采样节拍被毁；weekly 也会被 daily 堵。
- 解法：**按轮次分组** `aladdin-igniter-${round}`（daily/adsb/weekly 各一组），同轮次防双点、跨轮次并行。weekly 组名语义保留。

### 3. secret —— 无冲突
- 三文件共用 secret 名仅 `GH_PAT`（私仓 checkout）与 `ALADDIN_TOKEN`（ingest 鉴权）两件，同名同义，合并零迁移。
- 注意：合并文件 job 数变多，secret 注入面不变（仍只进 checkout 与 ingest step env），不扩散。

### 4. push heartbeat —— 有冲突面，须路由隔离
- daily 独有 push 扳机：push `.github/heartbeat.json` 只跑 ingest 单源 coingecko 快验（行读纪律），harvest job 以 `event_name != 'push'` 跳过。
- 合并后 push 会触发整个 igniter 文件；若路由不严，heartbeat 可能误触发 harvest/adsb/weekly 全量，烧 D1 行读（历史限额案）。
- 解法：路由 job 首判 event_name=push → round=heartbeat，只放行 ingest-heartbeat job，其余 job 条件全关；paths 过滤原样保留。验收加一条：heartbeat 触发时其余三轮 job 全 skipped 的 run 证据。

### 5. FAIL 语义 —— 三套不同，合并须逐 job 原样保留
- daily ingest：`needs: harvest` + `if: always()`（harvest 挂了 ingest 照跑），FAIL 只置旗不 exit（job 绿、日志留旗）。
- weekly ingest：FAIL exit 非零（job 红），且响应含 `"error"` 也置 FAIL；timeout 20 分钟。
- adsb sample：无 FAIL 旗，commit 失败即 job 红。
- 冲突风险：合并时若统一 FAIL 语义，daily 变红会误报、weekly 变绿会吞错。
- 解法：四 job 原样搬运、FAIL 语义逐 job 不动；路由 job 不吞子 job 结论；批次账记录每轮 fail_flag 原值。

### 6. harvest 私仓 commit 竞态 —— 真冲突，已有实证
- daily harvest 与 adsb sample 都 checkout 私仓 `gonghailink/aladdin-data` 并 commit 回 main。
- 实证：2026-11-28 run 46142959063，harvest 70 分钟窗内 adsb 落了 3 个 commit，裸 push 被拒 non-fast-forward，harvest 成功却 job 失败。现役两边都已加 pull --rebase 重试 3 次。
- 合并后竞态不变（仍是两个 job 写同一私仓），但同文件内更容易误以为「串行了」。
- 解法：rebase-retry 句两边原样保留；harvest `git add -A` 与 adsb `git add adsb` 路径不重叠，rebase 冲突概率低但非零——重试耗尽须批次账标 FAIL 不静默。禁止为消竞态把 adsb 串到 harvest 后（毁小时节拍）。

### 7. ingest 并发 —— 有并发面，无硬冲突
- daily ingest 25 源串行 curl（单源 150s 超时、间隔 3s），weekly 五腿串行；周一晨两者可同时打 `aladdin.333200.xyz/ingest`。
- 源清单不重叠（weekly 五腿 gba_* 永不进 daily SRCS，文件注释明令）；但 daily SRCS 含 `adsb` 一源，与 adsb 小时采样是「采样 commit + 日聚合 ingest」分工，非重复采集。
- 风险：同刻双 ingest 打同一引擎，D1 行读叠加（免费层 5M 行/天账户共享，行读纪律血统）。
- 解法：源清单逐字不变；round_id×source 幂等键上服务端后双点可判重；批次账记每轮 ingest 起止时刻，行读异常可归因。heartbeat 单源纪律不变。

### 8. 额度 —— 无新增冲突，路由 job 微增
- Actions 分钟：合并后条件跳过的 job 不计费，新增仅路由 job（每触发约数十秒，每小时 adsb 触发也多一截）。
- D1 行读：合并本身不增采集量；真正风险是 heartbeat 误触发全量（见第 4 项）与新旧 schedule 同挂双点火。
- 解法：切换单 commit、新旧 schedule 禁同挂超一轮；观察窗跑满 daily 两轮 + adsb 数轮 + weekly 一轮才销账。

## 冲突总表

| 面 | 判定 | 解法要点 |
|---|---|---|
| cron 时刻 | 重叠常态，无硬冲突 | 三 cron 原样，round_id 按计划节拍 |
| concurrency | 真冲突 | 按轮次分组，禁全局一组 |
| secret | 无冲突 | 两 secret 同名零迁移 |
| push heartbeat | 有冲突面 | 路由首判隔离，验收 skipped 证据 |
| FAIL 语义 | 三套不同 | 逐 job 原样，不统一 |
| 私仓 commit | 真冲突（已实证） | rebase-retry 保留，禁串行化 adsb |
| ingest 并发 | 有并发面 | 源清单不变，幂等键+批次账 |
| 额度 | 微增 | 单 commit 切换，禁新旧同挂 |

## 硬前置不变

GBA 自动首轮 schedule 证据未落账（2026-12-28 16:00 复查）前，weekly 原文件一字不动，
合并施工排其后。sellable=0、charging=false 不变；点火/首抓/付费源归掌舵人。
