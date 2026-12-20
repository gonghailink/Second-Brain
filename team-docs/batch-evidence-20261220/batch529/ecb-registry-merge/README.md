# ECB 注册合并（batch529/ecb-registry-merge）

判定：**过**（batch497 备稿已合并注册表 v5 正本）。测试 9/9 本席实跑，
凭证扫描 0。

## 合并
- 正本 `batch485/registry-v5-switch/source-registry-v5.json`
  276,259B sha256 `5244cc75…` → **279,357B sha256 `5f6e87dc…`**；
  合并前快照 `backup-pre-merge-source-registry-v5.json` 同目录可回滚。
- 乐观锁：现行 ecb 条目与 batch497 patch.before 逐字相等，唯一差异
  是 batch506 许可合并后新增的 `license_gate`——重基合并，
  `license_gate` 原样保留（conditional、`paid_api_eligible=false`，
  fail-closed 不变），不被旧候选覆盖。
- ecb 条目更新为五批合计 **150,255 行**（437 首采 106,623 +
  457 MIR 9,280 + 471 BSI 贷款 8,132 + 482 调整增速 3,428 +
  493 各国增速 22,792），本次新增登记 26,220 行；probe 修为
  2026-12-20 复核通；`rows_total`/`shelf_detail` 五件/`gaps` 4 条入册；
  顶层 `merge_gaps_batch529` 留痕。
- 计数不变 **82 源 / 25 边 / 炼金 7**；其余 81 源、边、炼金、
  采集排期、售卖站政策逐字不变（单测守）。

## 回归
本件 9/9、registry2 audit 过（82/25/7）、batch506 许可合并 6/6
（eligible=25 conditional=32 no=25）、batch485 switch OK、
alchemy/vendor/guanshi registry-v4 消费者 OK。

## 待补
MIR 存量利率面、企业分行业/住户分期限、2019 前回填、Frankfurter
退役对账、目录卡入台账 5356d4c6（脑嵌入阻断）、货架入仓/观势真
接线/日月节律、生产时点保留。未部署未接生产总线。
