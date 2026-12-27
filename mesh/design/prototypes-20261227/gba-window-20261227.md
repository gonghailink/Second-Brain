# GBA 首窗准备 · S6（2026-12-27 09:02 北京时间开工）

代码 liudi-gba-window-s6-1227，S6。不自销账，待指挥官验收。窗前不 dispatch。
开工登记：ack 2026-12-27 09:02:50、taken 09:02:52 北京时间，真延迟 21.82 秒，latency_unknown=false，开工行 09:02:54。
仓头亲核：sb434 本地 HEAD=`40c02ec6` 与派单仓头一致；fetch 后 origin/main 已进到 `f2d08193`（brain backup 2026-12-27T00:58:32Z，备份包提交，本单未合并未代办，交主席取信）；工作树脏 0。
旁证：triad all PASS（registry=2）；REFERENCE 24,699B 子弹头 grep 1（canonical 根治已推 f542821，09:00 整点镜像后仍 grep1）。

## 判定

首窗回读判定表备齐；自动首轮尚未发生，首个 schedule 窗 2026-12-28 周一 08:00 北京时间（ISO 2026-W53，星期亲核 Monday；今日 2026-12-27 Sunday）。窗前不手动 dispatch，不改 workflow。

## 现状真数（亲核）

- workflow `.github/workflows/aladdin-weekly.yml` 2,055B，sha256 `6d8f8b44…297de`，与十一核逐字节同版，未被今晨样机批改动。
- 触发面：`schedule cron '0 0 * * 1'`（行14，UTC 周一 00:00 = 北京周一 08:00）+ `workflow_dispatch` 手动口（行15）；concurrency 段行18 在位（group aladdin-weekly-single-ignition，cancel-in-progress=false）；`permissions:` 最小段仍缺。
- 五腿（行34）：`gba_sz_land gba_gz_land gba_sz_deal gba_gz_deal gba_bond`，每腿独立 invocation 串行 curl ingest，单腿超时 150s、腿间 sleep 3，job timeout 20 分钟；日志首行打印 `trigger=$EVENT_NAME`，每腿打印 `==> <src>` 与响应前 600 字符，响应含 `"error"` 或 curl 失败置 FAIL=1、exit FAIL。
- 运行史亲查（gh run list，只读）：至今仍只有 1 次运行 `50938353067`，2026-12-22T00:46:58Z 手动 `workflow_dispatch`，completed/success；schedule 自动运行 0 次。
- 防双点半闸：concurrency 只防并行、后到排队仍再打一轮；周键幂等补丁本地备好（gba-guard-patch-20261227.md，判定脚本 7/7），仓内本体未改、服务端 week 键去重未亲核。gw cron 不上线为注释纪律非硬闸。

## 窗后回读判定表（2026-12-28 08:00 后照表判，不提前下结论）

回读三数缺一不记自动首轮：①新 run 号（databaseId ≠ 50938353067）；②trigger=schedule（event 字段与日志 `trigger=schedule` 双对）；③五腿响应逐腿在册。

| 情景 | 证据形 | 判定 | 下一步 |
|---|---|---|---|
| A 自动首轮成立 | 新 run 号 + event=schedule + 五腿 `==>` 齐 + 每腿响应无 `"error"` + conclusion=success | 记自动首轮发生（仍不等于自动机制闭合：周键/permissions 未施工） | 报指挥官验收；闭合施工序照补丁件排格 |
| B 部分腿失败 | event=schedule、五腿齐、个别腿 `"error"`/curl 失败、conclusion=failure | 自动触发成立、采集部分失败，只补缺腿不整轮重打 | 缺腿清单报指挥官，补腿须其裁定后唯一操作人动手 |
| C 窗后无新 run | 08:00 后合理窗（GitHub schedule 可延迟数分钟至数十分钟）仍只有 50938353067 | 不判停摆、不手动 dispatch 顶替；先查 workflow 是否被禁用/仓头 schedule 是否仍在 | 证据报指挥官裁，不自作主张手动点火 |
| D 出现手动 run | 新 run event=workflow_dispatch | 不算自动首轮；查谁触发，同周与 schedule 撞双点风险标红 | 报指挥官；schedule 窗仍照 A/B/C 判 |
| E run 卡 queued/in_progress | 新 run event=schedule 未 completed | 只报在跑不下结论，等 completed 再照 A/B 判 | 不催不重打 |

回读命令（只读，窗后执行）：`gh run list --workflow aladdin-weekly.yml --limit 5 --json databaseId,event,status,conclusion,createdAt,headSha`；对新 run 号再 `gh run view <id> --log` 核 `trigger=` 行与五腿 `==>`/响应。日志含响应体，只摘腿名与成败，不外发凭证类字段。

## 窗前纪律

1. 2026-12-28 08:00 前不手动 dispatch（同周双点）；本单未 dispatch、未改 workflow、未读 secret 值。
2. 补丁（周键/permissions/注释订正）窗前不套用推仓，等指挥官验收排格、唯一操作人施工；改 workflow 会触发 CI 口径另算。
3. 三锁仍 0/17，本窗是既有周度采集自动触发首验，不等于新采集源点火/首抓/注册放行。

## 边界

只读核+落判定表，未 dispatch、未点火、未首抓、未注册、未改 workflow/本体、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。掌舵人不用动手。
开关账开工 2026-12-27T09:02:54+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
