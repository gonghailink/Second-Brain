# 三定时器合一设计核查（S5f，2026-12-28）

James 2026-12-28 11:35 问：三个定时器能不能取消变成一个。
本件只核查合并可行性与风险、产出合并图纸与施工序；**不实际取消现役定时器、不改调度、不点火、不首抓**。sellable=0 不变。

## 一句话结论

**能合，而且应该合——但合的是「一个点火器文件 + 内部分轮次」，不是把三轮采集合并成一轮。**
GitHub Actions 一个 workflow 可挂多个 cron，触发时 `github.event.schedule` 带出是哪条 cron，
路由 job 据此判轮次（daily / adsb / weekly / heartbeat），再条件跑对应 job。
三轮的节拍、源清单、失败语义全部原样保留，只收敛触发面与同步账（round_id/时间窗/幂等/防双点）。
判定：**可行·待施工**，但施工有硬前置（见下「施工序」第 0 步：GBA 自动首轮证据先落账）。

## 现役三定时器实数（亲核仓内 workflow 文件，2026-12-28）

| 定时器 | 文件 | cron（UTC） | 北京节拍 | 干什么 | 特有语义（合并时必须原样保留） |
|---|---|---|---|---|---|
| aladdin-daily | `.github/workflows/aladdin-daily.yml`（74 行） | `0 0,12 * * *` | 每日 08:00 / 20:00 两轮 | job1 harvest：checkout 私仓 aladdin-data 跑 harvest.mjs、metrics commit 回仓；job2 ingest：25 源串行逐源 curl `/ingest?source=X`（fred sec cftc wb frx safe ndrc caam eastmoney tic gov_policy scfi coingecko fao stats rbi nbim eurostat pboc shfe lme mot_port caac ccma adsb，单源超时 150s、源间 sleep 3） | push `.github/heartbeat.json` 只跑 ingest 且只采 coingecko 单源快验（行读纪律）；harvest 无新点不 commit；ingest `needs: harvest` + `if: always()`（harvest 失败也点火）；commit 回仓 rebase-retry 3 次防 ADS-B push race；FAIL 旗只记录、job 不 exit 非零 |
| aladdin-adsb | `.github/workflows/aladdin-adsb.yml`（35 行） | `13 * * * *` | 每小时 :13 | checkout 私仓跑 adsb_harvest.mjs 采样、样本 commit 回仓 `adsb/samples/<北京日期>.json` | 采集在 Actions 侧（CF 出口被 adsb.lol 429）；只采样不 ingest，引擎日聚合另走 daily 的 adsb 源；无新样本不 commit；rebase-retry 3 次 |
| aladdin-weekly（GBA） | `.github/workflows/aladdin-weekly.yml`（45 行） | `17 0 * * 1` | 周一 08:17 | 5 腿 gba_sz_land/gba_gz_land/gba_sz_deal/gba_gz_deal/gba_bond 串行逐腿 curl `/ingest` | concurrency 组 `aladdin-weekly-single-ignition`、cancel-in-progress=false（防双点半闸）；job 超时 20 分钟；FAIL 时 `exit $FAIL` 非零；五腿永不进 daily SRCS；gw cron 不上线防双点（注释纪律） |

三件共用 secret 名只有两个（`GH_PAT` checkout 私仓、`ALADDIN_TOKEN` ingest 鉴权），无 secret 迁移问题。
注：S5b 盘点写 daily 23 源，本件亲数 SRCS 串为 25 源，以文件实数为准，旧数待对账订正。

## 合并图纸：一个统一点火器 `aladdin-igniter.yml`

### 触发面（一个文件四条扳机，节拍一字不改）

```yaml
on:
  schedule:
    - cron: '0 0,12 * * *'   # daily 两轮
    - cron: '13 * * * *'     # adsb 每小时
    - cron: '17 0 * * 1'     # weekly 周一
  workflow_dispatch:
    inputs:
      round: { type: choice, options: [daily, adsb, weekly, heartbeat] }
  push:
    branches: [main]
    paths: ['.github/heartbeat.json']
```

### 路由 job（内部分轮次，round_id 在此诞生）

- 判轮次：`github.event.schedule` 等于哪条 cron 就是哪轮；dispatch 看 inputs.round；push 即 heartbeat。
- 产出 round_id 并写入 job outputs，后续所有 job/ingest 调用同带：
  `daily-20261228T0800+08` / `adsb-20261228T1113+08` / `weekly-20261228W53+08` / `heartbeat-<sha短>`。
  round_id 按**计划节拍时刻**生成，不按实际触发时刻——GitHub schedule 实测延迟 3h40m–5h41m，
  迟到轮次仍归属原计划截面，偏差账标 late，不冒充准时（承 S5b 时间窗容差）。
- 时间窗声明随 round_id 一起产出：本轮数据截面时刻 = 计划时刻，容忍窗按官方发布时刻定，
  窗外到达的源标 late 入偏差清单，不截断不猜。

### 条件 job（原样搬运，只加 round_id 与幂等键）

| job | 条件 | 内容 |
|---|---|---|
| harvest | round=daily | 原 daily job1 原样（checkout 私仓→harvest.mjs→无新点不 commit→rebase-retry） |
| ingest-daily | round=daily 或 heartbeat，且 `always()` 于 harvest 之后 | 原 daily job2 原样；heartbeat 只采 coingecko；每源 curl 加 `&round_id=<id>` |
| sample-adsb | round=adsb | 原 adsb job 原样（采样→无新样本不 commit→rebase-retry） |
| ingest-weekly | round=weekly | 原 weekly job 原样（五腿、20 分钟超时、FAIL exit 非零）；每腿 curl 加 `&round_id=<id>` |

### 防双点（从半闸升硬闸）

1. **concurrency 按轮次分组，不全局一组**：组名 `aladdin-igniter-<round>`、cancel-in-progress=false。
   若全局一组，每小时 adsb 会排队等 daily 约 70 分钟 harvest 窗，采样节拍被打乱——这是合并最大的隐藏坑。
   weekly 组名沿用单点火语义，手动 dispatch 撞 schedule 仍不双打。
2. **幂等键 `(round_id, source)`**：ingest 端唯一键，重复点火同轮同源只 skip 不双写
   （推广本地样机 entries 哈希判重 + GBA 周键；服务端落地前先在点火器侧记批次账，见施工序）。
   这一步把「防双点」从 concurrency 半闸（只防并行）升为硬闸（防重复执行）。
3. **单触发源互斥**：合并后自动触发只剩 GitHub schedule 一处；gw cron 派发永不上线采集，
   从注释纪律升级为配置检查（gw cron-router 无采集 job 行，验收时查账）。

### 批次账与偏差清单（合并的真正收益）

统一点火器每轮收尾产出一行批次账：round_id、应到源数、实到、缺谁、迟到多久、FAIL 旗。
落点先文件后总线：先 append 进仓内账本文件随 commit 回仓（零新依赖），
数据源融合器官（S5 设计）源账落地后改写总线 D1，驾驶舱只读渲染。
没有这本账，合并不过是把三个文件挪成一个文件；有了它，「同时采集」才第一次可验收。

## 风险核查

| 风险 | 等级 | 说明与对策 |
|---|---|---|
| GBA 自动首轮证据污染 | **高·硬前置** | weekly 首个 schedule 窗 2026-12-28 08:17（改错峰后）至今未见 schedule run，16:00 复查欠账未清。此时删/改 weekly 文件，自动首轮证据链断裂，永远说不清「自动跑通过没有」。对策：首轮 schedule run 落账（run id + trigger=schedule + 五腿）之前，weekly 原文件一字不动；合并施工排在其后。 |
| 单文件爆炸半径 | 中 | 一个 YAML 写错，三轮全停（现状错一个停一轮）。对策：合并文件先与现役三件并行影子跑（只 dispatch 手动验路由与 round_id，不挂 schedule），验绿才切换；切换 commit 单独一件，revert 即回滚。 |
| concurrency 全局排队 | 中 | 见上，按轮次分组解决；验收时专门验 adsb 轮不被 daily 轮阻塞。 |
| schedule 延迟/丢弃不因合并改善 | 中·如实标注 | GitHub schedule 延迟是平台行为，三条 cron 挂一个文件仍各自延迟。合并解决的是同步账与防双点，不解决准时；准时靠 round_id 计划截面 + late 标记兜底，不冒充。 |
| harvest/sample 同仓 push race | 低·已有对策 | 两 job 都 commit aladdin-data main，现状已有 rebase-retry 3 次；合并后同轮内 harvest 与 sample 永不同时（不同 round），跨轮 race 与现状相同，对策原样保留。 |
| heartbeat 语义丢失 | 低 | push 扳机与 coingecko 单源快验是行读纪律（D1 免费层）的一部分，图纸已原样保留；验收查 heartbeat 轮只打一源。 |
| 失败语义被抹平 | 低 | daily FAIL 不 exit、weekly FAIL exit 非零，现状不一致但各自有因；合并时逐 job 原样保留，不顺手统一，统一另议。 |
| Actions 额度 | 低 | 合并后 run 数不变（cron 条数不变），分钟数不变；路由 job 增约数十秒/轮，可忽略。 |

## 回滚保留

- 切换前：现役三文件原样在仓，合并文件影子期不挂 schedule，零风险。
- 切换 commit 只做两件事：给 `aladdin-igniter.yml` 加三条 schedule、删三旧文件（或先 disable 后删，见施工序）。
  回滚 = revert 该 commit，三旧文件与 schedule 原样恢复，round_id 账本文件保留不删（证据不回滚）。
- 切换后观察窗：至少跑满 daily 两轮 + adsb 数轮 + weekly 一轮（即到下一个周一）才算切换成立；
  窗内任一轮缺跑且非平台延迟可解释，立即 revert，不带病观察。

## 施工序（逐件可划行）

0. **前置**：GBA 自动首轮证据落账（16:00 复查结论入账）；未落账前本图纸只备不施工。
1. 写 `aladdin-igniter.yml` 路由 + 四 job（不挂 schedule，只 dispatch/push 扳机），手动 dispatch 四轮逐轮验：
   路由判对、round_id 形对、源清单与现役逐字对平、heartbeat 只打 coingecko。
2. ingest 调用带 `round_id` 参数（服务端先忽略未知参数须亲核；若服务端拒未知参数，先服务端放行再带）。
3. 批次账 append 落仓 + 偏差行产出，影子轮次账面与现役日志对平。
4. 切换 commit：igniter 挂三条 schedule + 三旧文件 disable（保留文件一周）→ 观察窗 → 删旧文件。
   禁止新旧 schedule 同挂一轮以上（双点火），切换须在一个 commit 内完成加新删旧的 schedule 面。
5. 服务端 `(round_id, source)` 幂等硬闸落地（阿拉丁 ingest 侧），防双点半闸升硬闸；
   与数据源融合器官源账（S5 图纸 D1–D8）汇合，批次账改写总线。
6. 验收：观察窗四轮型全跑通 + 批次账偏差清单自动产出 + adsb 不被 daily 阻塞实证 → 销账。

保留域不变：点火/首抓/付费源/首收/sellable 翻转归掌舵人；本图纸不预开任何新源，
源清单与现役逐字一致，合并只动触发与账，不动采集内容。
