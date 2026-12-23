# Actions 额度查证稿（2026-12-20，五线十九批第4线）

承 batch10/actions-disabled.md：dispatch 422「Actions has been disabled for this repository」、permissions enabled=true、末次运行 50557339620 停 00:05Z（六弟 LIUDI202612200027 转述层）。本稿查「额度耗尽」这一最疑根因是否成立、认证查路有无、解法与省额度法。

## 认证查路实查（一手，2026-12-20 11:36 CST）
- gw 总线 github 工具族：无 actions/workflow/billing 工具（tools 清单 grep 仅 run_secret_scanning）。
- GitHub 官方 MCP 连接器（已 connected）：工具表无 actions/billing 类，只读白名单更无。
- 公开未认证 REST：batch10 实查四端点全 403 rate limit，私有仓本就看不到明细。
判定：**本席现有通道查不到 Billing 用量与 workflow state**，不冒充已查。定案查法只剩账号本人：GitHub Settings → Billing and plans → Plans and usage 看 Actions 用量/重置日；或仓 Settings → Actions 看禁用态。调 spending limit 属钱保留域。

## 额度规则（外部源，2026-12-20 检索，三源一致）
- 私有仓 Free 计划含每月 $12 计算额度 ≈ 2,000 Linux 分钟（Linux $0.006/分、Windows $0.010/分、macOS $0.062/分，macOS 约 10 倍速烧额度，$12 只够约 193 macOS 分钟）。
- 无付款方式或 spending limit 为 $0（默认）时，额度用完 Actions 直接停、dispatch 被拒，与 422 现象吻合；permissions 仍 enabled 亦吻合（仓级开关没关，账单层停）。
- 额度按账单周期重置，重置日以账号 Billing 页为准（本席查不到，待补）。

## 本仓烧额度量级估算（本地实数 + 派生估算，标签分明）
一手实数（本地仓，2026-12-20 实查）：
- 11 个 workflow；定时类：aladdin-adsb 每小时、aladdin-daily 每日 2 次、brain-backup 每日、brain-singularity 每日、ci-macos-retry 每日 2 次。
- ci.yml 含 matrix [macos-latest, windows-latest]（timeout 45 分）+ 多个 ubuntu job + windows job。
- 12 月至今提交 474 个，其中 12-18 起 332 个；12-19 paths-ignore 落地前，协同信 push 也触发全套 CI。

派生估算（假设单次 CI 全套约 15–30 Linux 等效分钟、macOS 腿单次约 5–10 分钟×10 倍速）：
- 光 macOS 腿：474 次 push 里哪怕只有 40 次跑满 macOS 腿 5 分钟 = 200 macOS 分钟，已超 $12 全池（约 193 分钟）。
- 定时类 12-01→12-20：adsb 约 480 跑 + 其余约 120 跑，每跑 1–3 分钟计 600–1,800 分钟。
- 两项叠加远超 2,000 分钟池。**12-20 前后额度耗尽、Actions 被账单层停用，与时间线吻合。**

## 判定
**待补（强嫌疑成立，未定案）**：额度耗尽是三选一里唯一与全部证据（422 + permissions enabled + 烧量级 + 停摆时点）吻合者；账号风控/手动禁用无任何支持证据。定案差一步：掌舵人 Billing 页一眼（用量是否 $12 用满、重置日哪天）。

## 解法三选（呈裁，不自决）
1. **等重置**（零成本）：重置日到自动恢复；期间 CI 绿运行号、GBA 首轮（12-21）、brain-backup 每日包全停——备份今日包未见与此同源，风险在备份断档。
2. **调 spending limit**（钱，保留域）：小额上限（如 $5–10/月）保 CI+备份不断；超额按 Linux $0.006/分计。
3. **省额度改造**（无论选 1/2 都该做，开发面可先行备稿）：
   - ci.yml macOS/Windows matrix 腿改仅 tag/手动触发，日常 push 只跑 ubuntu（单项省约九成 CI 烧量）。
   - aladdin-adsb 每小时改 gw cron 或降频；定时类能迁总线的迁总线。
   - CI 加 concurrency cancel-in-progress，连推只跑最后一轮。
   - paths-ignore 已落地（001b90c7），信 push 不再烧。
