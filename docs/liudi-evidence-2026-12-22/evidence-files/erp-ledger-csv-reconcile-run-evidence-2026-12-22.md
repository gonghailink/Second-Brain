# S4真功能证据：ERP账簿CSV导入→对账运行端到端（2026-12-22）

停刷模板后首件：不写新税种闸，做真账接口本地端到端。

## 实物
- 核心 `erp-ledger-csv-reconcile-run-core.mjs` 4,408B sha256 `0a9dd10a`
  - `parseCsv` + `reconcileRun(子账CSV, 总账CSV)`：逐科目子账净额 vs 总账余额勾稽差额、未匹配科目（双向）、重复ref、试算借贷差、报告哈希
  - 金额只用合成数，报告标注 `synthetic=true`；`productionReady=false`、`writesSourceLedger=false`
- 验证 `verify-erp-ledger-csv-reconcile-run.mjs` 3,378B sha `48bfb762`：实跑 **12 pass / 0 fail**，回读复跑仍 12/0
- 驾驶舱追加 `section#erp-ledger-csv-reconcile-run`（追加前 chair-pre-append-guard pass；追加后重复id 0、坏脚本0、开闭对平，驾驶舱 4,948,539B 并行增长报告时重数）：双textarea预填合成账簿+运行按钮+报告输出+localStorage

## 合成账簿跑通结果（金额全合成）
- 1001-cash 子账净额700 = 总账700，差0 reconciled
- 1122-receivable 子账300 vs 总账250，差50 difference
- 2202-payable 子账有总账缺、6602-expense 总账有子账缺，unmatched 2
- 重复ref SYN-005 检出；试算借1500/贷2100/差-600；summary 1平/1差/2未匹配，总绝对差50
- reportHash `d2d5446bfef09e33` 稳定

## 边界照实
本地样机，未部署、不接真账、不写源账；CSV为简单逗号分隔（不支持引号内逗号/多币种/期间维度），科目映射与真源账只读路由待指挥官裁。截图未做（无Chromium/Playwright，装机须批准）。

待指挥官验收，不自销账。
