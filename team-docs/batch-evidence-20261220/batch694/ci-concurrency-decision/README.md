# batch694 CI concurrency 裁定（2026-12-20 20:38 CST）

判定：**裁定部署 concurrency 取消旧跑（batch605 补丁原样）/ 明确否决 team-docs/** paths-ignore / 部署动作归指挥官走出远门凭证一次性推**。本件只裁定+复验，未改 workflow、未推仓。

## 一手实况（裁定当刻）

- CI 已转绿：六弟修复 `a6f9e158` 后运行 50625293438、50625450415 两连绿（batch688 一手核）。
- 浪费未治且正在发生：20:38 CST 快照 **3 套 CI 同时 in_progress**——50625734449（inc154）、50625925144（inc155）、50626094424（inc156，HEAD `42467a29`），全是证据增量连推，每套 6 job 约 4.5 分钟；前两套结论对已被取代的 commit 无价值。
- 现行 ci.yml 仍无 concurrency，paths-ignore 只有 `mesh/**`（本地回读）。
- batch605 补丁对当前 HEAD `git apply --check` 仍干净通过（本件复验，见 test）。

## 裁定（两选一落定）

1. **采 concurrency**：`ci-concurrency.patch`（+13 行，只动 ci.yml）原样部署。main 连推新推取消旧跑、最新 commit 永远跑完拿结论；PR 按号分组；workflow_dispatch 唯一组不互杀；v* 发布分支豁免。batch605 测算当日 40 轮中 30 轮会被取消，估省 ~337 job-分钟/~892 权重分钟（prorated 估算非账单）。
2. **否 team-docs/** paths-ignore**：证据推正是 privacy guard 该看的面，免跑会在 docs/ 误塞时留盲区、等下次代码推才暴露。concurrency 已治浪费且零盲区。纠 batch688 一处口径：batch605 补丁**不含** team-docs ignore，是明确否决项，不是待部署内容。
3. 证据增量合并降频不作替代：节律由交付驱动，靠人合并不可靠；concurrency 是结构解。

## 部署与验收（指挥官亲手，workflow 凭证规矩）

1. 改 `.github/workflows/**` 直接走 gw 出远门凭证（classic token 带 workflow 权限）一次性推，不拿日常 OAuth 试错（2026-12-19 定版）。
2. 验收：部署后自然连推两笔，旧轮变 cancelled、新轮跑完 success，带两轮号销账；macOS-retry 看门狗只处理 failure，cancelled 不触发（batch605 已核）。
3. 回滚：revert 部署提交即恢复，无数据面影响。
4. 部署后一周对账权重分钟，对 batch585 采集档预算口径。

## 待补

- 指挥官部署+连推验收轮号；一周权重分钟对账。脑登记待 embedding 恢复。
