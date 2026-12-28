# 三定时器仓位与合并方式核查（2026-12-28，slot S5g）

## 一句话结论
三个定时器在同一个仓（gonghailink/Second-Brain 的 .github/workflows/），但采集不是全在同一个仓：定时器在主仓、采集脚本与数据湖在 aladdin-data 私仓、ingest 引擎是独立服务 aladdin.333200.xyz。合并最合适：主仓内合成一个 workflow 文件、三个 cron 触发同一个点火器、按触发时刻分轮次（round_id），采集脚本与 ingest 服务不动——最小改动、风险最低。

## 实数（亲查 workflow 文件）
| 定时器 | 文件 | 行数 | cron | 干什么 |
|---|---|---|---|---|
| aladdin-daily | .github/workflows/aladdin-daily.yml | 74 | `0 0,12 * * *`（北京 08:00/20:00） | checkout aladdin-data 跑 harvest.mjs 提交 metrics；job2 逐源 curl `$BASE/ingest?source=$src`（25 源，单源超时 150s） |
| aladdin-adsb | .github/workflows/aladdin-adsb.yml | 35 | `13 * * * *`（每小时 :13） | checkout aladdin-data 跑 adsb_harvest.mjs 提交样本；ingest 日聚合 |
| aladdin-weekly | .github/workflows/aladdin-weekly.yml | 45 | `17 0 * * 1`（周一北京 08:17） | GBA 五腿逐源 curl ingest；concurrency 单组 cancel-in-progress=false，job 超时 20 分钟 |

三者共同点：都在主仓、都 checkout 私仓 gonghailink/aladdin-data（harvest 脚本与数据湖在那边）、ingest 都打同一个服务 https://aladdin.333200.xyz/ingest?source=X（Bearer ALADDIN_TOKEN）。主仓 src 内无 ingest 引擎本体（仅 integrations 路由提及），引擎是独立 Worker 服务。

## 回答「采集是不是都是同一个仓」
不是。三处分工：①定时器=主仓 Second-Brain；②采集脚本+数据湖=aladdin-data 私仓；③ingest 引擎=aladdin.333200.xyz 独立服务。合并定时器只动①，②③不用搬——搬仓反而是大手术、风险高、无收益。

## 合并最小改动方案（一个点火器）
1. 新建 .github/workflows/aladdin.yml：三个 cron 全保留（`13 * * * *`、`0 0,12 * * *`、`17 0 * * 1`）+ workflow_dispatch 带 round 参数；一个 job 按 github.event.schedule 分轮次：每小时=adsb 轮、每日两档=daily 轮、周一=weekly 轮，生成 round_id（如 20261228-daily-0800）透传 ingest（`&round=$ROUND_ID`，引擎未认前忽略不报错须先核）。
2. concurrency 统一单组 cancel-in-progress=false（三轮互斥防撞，承 weekly 现有纪律）；timeout 按最长轮次设。
3. 旧三文件先改名 .yml.disabled 保留一周回滚，观察三轮各跑通一次再删；不直接删（进化=删除但须有回滚窗）。
4. GitHub schedule 本仓实测延迟 3h40m–5h41m：合并后仍靠 round_id+时间窗容差对齐，不靠整点准时；GBA 首轮自动证据等 2026-12-28 16:00 复查，合并施工排在其后不污染证据。

## 风险
- 三轮同文件后单轮失败重试粒度变粗：用 job 级 if 分轮、失败只重跑该 job 缓解。
- concurrency 单组可能让 adsb 小时轮排队等 daily 长轮：adsb 样本按北京日期分日、迟到标 late 可接受；或 adsb 独立 concurrency 组、daily/weekly 同组（二选一，推荐后者保小时样本新鲜）。
- round 参数引擎侧未支持前只是透传标记，批次账本落地（同步机制施工序③）才闭环。
- 取消旧定时器属调度变更，施工前报掌舵人确认；本核查未改任何现役调度。

sellable=0、charging=false、三锁 0/17 不变；未点火、未首抓。
