# GBA schedule route A 施工单（2026-12-20）

## 现状实数（一手查账本仓）
- `.github/workflows/aladdin-weekly.yml`：仅 `workflow_dispatch`，无 schedule；五腿 gba_sz_land/gba_gz_land/gba_sz_deal/gba_gz_deal/gba_bond 逐腿独立 invocation，永不进 daily。
- 12-13 手工首打已对账；自动首轮 2026-12-21（周一）；防双点 v2 草案未落仓（PACK.md 待验收一包）。
- 裁定：route A 加 schedule 落仓（CMD202612200034），唯一操作人六弟，时点由其登记。

## 落地步骤
1. 防双点 v2 先落仓：concurrency group `aladdin-weekly`（cancel-in-progress: false）+ 周键幂等（ISO 周号查本周已有成功 run 则跳过）。
2. yml 加 schedule：`cron: '0 1 * * 1'`（UTC 周一 01:00 = 北京周一 09:00，避开 daily 08:00 点火峰）；保留 workflow_dispatch 手工兜底。
3. workflow 文件经 gw 总线出远门凭证推（classic token 带 workflow 权限），不拿日常 OAuth 试错；推后回读 yml 原文核 schedule 在位。
4. 确认 gw cron 无 aladdin-weekly 派发行（route B 不并行），防双触发源。
5. 12-21 09:00 首轮：六弟唯一操作人盯 run，五腿逐腿对账（响应无 error、行数入湖），结果发账本信销账。

## 防双触发验证
- 推仓后查 Actions runs：schedule 触发仅 1 个 run/周；同周手工 dispatch 被周键幂等拦或明确标记手动轮。
- concurrency 生效验证：两 run 并发时后者排队不并行点火。
- gw cron_jobs 查无 weekly 派发行（只读核对，截图/查询结果入信）。
- 首轮后对账：五腿各 1 次 invocation，无重复入湖行（按 source+周键查）。

## 验收
- yml 回读含 schedule+concurrency；12-21 run 绿、五腿对账信；双触发三查全过才叫自动首轮，未过按手动轮记账。
