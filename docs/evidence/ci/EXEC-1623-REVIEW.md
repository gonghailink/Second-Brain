# 16:23 首窗执行单复核（2026-12-24，图纸行:CI）

只本地复核、未联网、未取数、未改仓、未改 workflow，price=null。
复核对象 THREE-LEDGER-1623-EXEC.md，对照 first_window_fetch.py、
FIRST-WINDOW-SIGNOFF.md、QUEUED-FIRST-CHECK.md、
CONCURRENCY-EFFICACY.md、RED-STEP-READY.md、REHEARSAL-1623.md。
**复核过 ≠ 首窗已跑 ≠ 三账已过 ≠ CI 全绿。** 三账仍未验。

## 对平项（实查）

- 六取数名/口径：脚本 plan 与执行单步2/步3、签收表逐名一致；
  B1 只认 queued_total_ci_yml、全仓数只参照，三处同口径。
- 双闸：默认 dry-run 零网络（本复核实跑 plan 六取数）；
  --execute 无 --i-am-chair HOLD exit2；GET 白名单精确匹配、
  rerun/cancel/dispatch 段拒绝。
- verdict=fetched_jobs_only、jobs_truncated、bundle/TSV 落点名、
  已存在不覆盖：脚本与执行单/签收表一致。
- 基线三数（queued 约47/旧红 run 51436129547/M1 绿0第三天）、
  差≤2 记过、闹钟未响不手动冒充、19:41 续验：各表一致。
- 本地基线实跑：四套 unittest 36/36 OK；目录全套 85 测 OK
  （本件落档前时点）。静态/合成证据，不顶替首窗实跑。

## 抓出的漂移与缺口（首窗前须主席知悉，未擅自改脚本）

1. **无 failure 轮时前五取数不落盘（最重）**：脚本选不到目标 run
   直接 verdict=待补 exit1，不写 bundle。账三待补属预期，但账一
   B1 对平与账二六项判定共用的前五数随之无原始证据，与执行单
   「一次取齐、原始先落档」相悖。首窗若遇此情形：主席须当场手取
   前五数另落档再判账一/账二，不许凭终端输出填表；或主席令改
   脚本先落 bundle 后选目标（改后重跑四套自测）。
2. **选目标口径漂移**：执行单/签收表写 main 近5轮、不够扩10并
   登记；脚本直接 per_page=10 全窗选最近 completed+failure，
   无近5/扩10区分登记。实跑后签收表「扩10须登记」格按实填
   「脚本十轮窗」，不许事后声称只用了近5轮。
3. **已存在检查在取数之后**：bundle/TSV 名含目标 run id，开窗前
   无法预检；脚本六取数全取完才查存在，撞名 HOLD 时本窗数
   不落盘。处置照执行单：改名留痕后重跑，并登记两轮 fetched_at
   差，B1 对平以第二轮时刻为准。
4. **账一回读不在脚本内**：macos_retry_recent 只回 id/status/
   conclusion/created_at；Summary 五列表、注解条数、作业时长须
   主席另行只读回读闹钟轮（gh run view / 作业日志），执行单步1
   已写明但未给命令，首窗勿误以为脚本输出含 A5/A6/B5。
5. **判定6 构成需人工解析**：脚本 summary 只给 by_workflow_id
   数字 id 计数，desktop macos 是否大头须回 bundle 原始
   workflow_runs 的 name/path 核，不许凭 id 猜工作流。
6. **截断下限**：queued 两取数 per_page=100，total>100 时
   B2–B4（最长排队/WARN/ALERT）派生为下限、巡检表同截断；
   两路同截断对平过不证阈值形态全过，签收注明 total 与截断。
7. bundle 先写、TSV 后写，中途失败留半套证据：重跑撞名 HOLD，
   先登记半套落点再改名，不删原始件凑整套。

## 首窗照单要点（不改判定线）

- 16:18 开窗前：dry-run 看 plan、基线三数在手、落点目录确认。
- 16:23：先回读闹钟轮（账一 A 节），再双闸实跑六取数；
  verdict 非 fetched_jobs_only 先看缺口1/3 处置再填表。
- 三账分开判、签收表逐格实填、升乙观察首行当场记；
  cancel/rerun/改 workflow 本单不授权，workflow 走 gw 总线凭证。
- 窗后回报三行实数带时刻来源；待补逐项写缺什么样本，
  19:41 续验，不说「CI 全绿」。

## 诚实边界

本复核只证执行单与脚本/签收表本地对平及缺口已明标；
首窗实跑、巡检 Summary 实形态、红步名、三账判定全欠 16:23。
缺口1/2 是否改脚本或改执行单口径，待主席裁，未裁照上处置。

## 指挥官裁 2026-12-24 15:52
无failure轮先落bundle后选目标，改脚本。
