# CI 闹钟窗准备 · 2026-12-27 16:23（S4）

代码 `liudi-ci-alarm-prep-s4-1227`。begin ack 2026-12-27 08:57:58、taken 08:58:00 北京时间，真延迟 17.32 秒，latency_unknown=false，开工行 08:58:01。仓头亲核 sb434 fetch 后 HEAD=origin/main=`40c02ec6`，与派单一致，工作树干净。

## 判定

**16:23 闹钟窗五条件预判全过，目标仍为 run `51971938905`；只准备、不手动 rerun/cancel，整跑仍 failure 未绿，doors4 未销账。**

## run 现状（08:58 只读亲核，gh api）

- run `51971938905`：name=CI、event=push、status=completed、conclusion=failure、run_attempt=2、head_sha=`62ae433c`、created 2026-12-27 00:00:11 北京时间、updated 00:30:43 北京时间。
- jobs：test success（00:00:19–00:13:04，steps=15）；smoke / mass-delete-guard / desktop-linux / desktop (windows-latest) / hooks-windows 均 success；eval-full skipped；`desktop (macos-latest)` completed/cancelled、steps=0、00:15:41–00:30:42 排队窗。坏 job 恰好只有 macos cancelled，容量症形状不变。
- 全仓最近跑：最新 completed CI 仍为 `51971938905`（其后只有 brain-backup in_progress、aladdin-adsb `52032748515` 08:39 schedule success、aladdin-daily dispatch in_progress、brain-singularity success，均非 CI，不换目标）。mesh-only 推仓不触发新 CI；窗前若有非 mesh 推仓出新 CI，目标切换须重核。

## 五条件判定表（16:23 北京时间，cron UTC `23 8`，次窗 19:41）

| # | 条件 | 现值 | 16:23 预判 |
|---|---|---|---|
| 1 | conclusion=failure | failure | ✓（除非窗前新 attempt 改判） |
| 2 | attempt<8（总上限） | 2 | ✓ |
| 3 | run 年龄<48h | created 00:00:11 | ✓ 届时约 16.4h |
| 4 | 距上次 attempt 更新满 2h（跨窗） | updated 00:30:43 | ✓（14:23 后若有 attempt 更新则重算） |
| 5 | 坏 job 恰好只有 macos cancelled | 恰好一个，steps=0 | ✓ |

五项齐才补跑，每窗最多 1 次；看门狗 `ci-macos-retry.yml` schedule 路只看 main 最新 completed CI。验收分清 run 号：旧跑 `51956410533` 与目标 `51971938905` 不混报，不把旧跑补绿冒充新仓头绿。doors4 销账须整跑 success 原文 + 指挥官按原数验收，test 面绿不代替。

## 边界

只读核+落件：未手动 rerun/cancel、未推仓、未发信、未改本体、未碰 D1、未删件、未弹新卡。delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。不自销账，待指挥官验收。
