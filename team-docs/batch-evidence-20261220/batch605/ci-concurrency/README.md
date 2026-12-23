# batch605 CI 并发治理（concurrency cancel-in-progress）

判定：**补丁备过（git apply --check + YAML 解析 + 4/4 测试实跑）/ 部署待指挥官走出远门凭证推 workflow**。承 batch599 附带浪费面、batch594 首跑回读。本线未改仓、未推、未动生产 workflow。

## 浪费面实数（一手，gh Actions API，2026-12-20 19:47 CST 快照，UTC 当日）

- CI 共 **40 轮**（push）：37 轮 completed/failure、3 轮 in_progress，success 0（红因 batch599 privacy guard 19 件 docs/，不在本单修）。
- **30 轮在上一轮未跑完时就已启动**——每推一轮全套 6 job 并行烧，旧轮结论对已被取代的 commit 毫无价值。
- 单轮成本实测（#270/#271 逐 job）：14 job-分钟（未加权）；按 macOS×10/Windows×2 权重 **37 权重分钟/轮**，其中 desktop macOS 一项占 20。
- 模拟 cancel-in-progress 回放当日 40 轮：30 轮会被新推取消，省墙钟重叠 **102.8 分钟**，按单轮成本折算估省 **~337 job-分钟 / ~892 权重分钟**（估算，口径见 result.json，prorated 非账单实数）。

## 方案（ci-concurrency.patch，+13 行，只动 ci.yml）

```yaml
concurrency:
  group: ci-${{ github.event_name == 'workflow_dispatch' && github.run_id || github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ !startsWith(github.ref, 'refs/heads/v') }}
```

- main 快速连推：新推取消被取代的旧跑，**最新 commit 永远跑完拿结论**，中间 commit 无结论（标准做法；要查中间 commit 可手动 dispatch）。
- PR 按 PR 号分组互不误杀；workflow_dispatch（eval-full）唯一组，不取消也不被取消。
- 发布分支 v* 豁免取消，每 commit 保留结论。
- 与 macOS-retry 看门狗无冲突：一手核其脚本只处理 conclusion=failure，cancelled 直接 skip。
- **不加 team-docs/** paths-ignore**：证据推正是 privacy guard 该看的面，免跑=误塞 docs/ 要等下次代码推才暴露；concurrency 已治浪费且零盲区（batch599 两选一，裁①否②是）。

## 部署与验收（指挥官）

1. 改 .github/workflows/** 走 gw 出远门凭证（workflow 权限）一次性推，勿拿日常 OAuth 试错。
2. 推后连推两笔（或等自然连推）：旧轮应变 cancelled、新轮跑完；带两轮号销账。
3. 红本身仍归六弟修 19 件 docs/ 平移（batch599 修法），concurrency 只止血不治红——修完一推即验绿。

## 待补

- 部署+连推验收轮号；部署后一周对账权重分钟（对 batch585 采集档预算口径）。
- concurrency 组 pending 只保留一轮的 GitHub 语义已含在模拟口径内（被取代即取消，估算偏保守）。
