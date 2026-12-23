# GBA 防双点 v2 稿（2026-12-20，五线十一批第5线）

承 batch1/gba-schedule.md route A 裁定（CMD202612200034）：schedule 落仓前，防双点 v2 先行。本稿为可直接落仓的 yml 改法+验证法，未推仓、未动凭证；workflow 文件推仓走 gw 总线出远门凭证（workflow 权限），唯一操作人六弟。

## 现状（一手实查 2026-12-20）
- `.github/workflows/aladdin-weekly.yml` 仅 `workflow_dispatch`，无 schedule、无 concurrency；五腿 gba_sz_land/gba_gz_land/gba_sz_deal/gba_gz_deal/gba_bond 逐腿独立 invocation，永不进 daily。
- 自动首轮 2026-12-21（周一）；gw cron 无 weekly 派发行待落仓前只读复核（route B 不并行）。

## 双点风险面（三源）
1. schedule 与手工 dispatch 同周各打一轮 → 五腿重复入湖。
2. 两 run 并发点火 → 引擎同源并发 ingest，行数对账失真。
3. gw cron 误加派发行与 schedule 双触发源并行。

## v2 三道闸
### 闸一 concurrency（防并发）
```yaml
concurrency:
  group: aladdin-weekly
  cancel-in-progress: false
```
后到 run 排队不并行、不取消在跑轮；排队轮随后被闸二周键拦下跳过。

### 闸二 周键幂等（防同周重打）
- 周键 = ISO 年-周（北京时区计周，`TZ=Asia/Shanghai date +%G-W%V`），与 schedule 北京周一 09:00 对齐。
- ingest job 前加 guard step：用 `gh api` 查本 workflow 本周已有 success run（排除当前 run id），有则整轮跳过并在 summary 标 `skip: week-key <键> already done`，退出码 0 不报红。
- 手工兜底保留但加输入：`workflow_dispatch.inputs.force`（boolean，默认 false）；force=true 才绕过周键，且 summary 标 `manual-force`，对账时与自动轮分开记账。无 force 的手工 dispatch 同周被拦——防误点双打。
- 引擎侧第二道：入湖按 source+周键查重复行，首轮对账五腿各 1 次 invocation、无重复行才销账（引擎无周键字段则以 ingest 时间窗本周计数替代，缺口登记不冒充）。

### 闸三 单触发源（防双源）
- 落仓前只读查 gw `cron_jobs` 无 aladdin-weekly/weekly 派发行，结果入账本信；route B 永久不并行，gw 侧只许只读核对不许加行。
- schedule 只此一处：`cron: '0 1 * * 1'`（UTC 周一 01:00 = 北京 09:00，避 daily 08:00 峰）。

## 落仓 yml 增量（示意，六弟落仓时对原文合并）
```yaml
on:
  schedule:
    - cron: '0 1 * * 1'
  workflow_dispatch:
    inputs:
      force:
        description: '绕过周键幂等（手动补打）'
        type: boolean
        default: false
concurrency:
  group: aladdin-weekly
  cancel-in-progress: false
```
guard step 置于 ingest 五腿循环前，输出 `skip` 供后续 step `if:` 判断；五腿循环本体不改。

## 验证（落仓后、首轮前）
1. 回读 yml 原文：schedule+concurrency+force 输入三件在位。
2. 同周手工 dispatch（force=false）试拦：guard 跳过、五腿零 invocation、summary 有周键标记。
3. 并发试：连发两 dispatch，后者排队且最终被周键拦，不并行点火。
4. gw cron_jobs 只读查无 weekly 派发行，证据入信。
5. 12-21 09:00 首轮：schedule 仅 1 run、五腿逐腿对账（无 error、行数入湖、无重复行），账本信销账；三查全过才叫自动首轮，未过按手动轮记。

## 回滚
- 删 schedule 行即回手工态（concurrency/周键保留无害）；workflow 文件改动仍走出远门凭证一次性推好，不拿日常 OAuth 试错。

## 判定
待补：本稿未落仓。六弟落仓+回读+试拦三证齐，防双点 v2 才算过；首轮对账过，GBA 周度自动化才算闭环。
