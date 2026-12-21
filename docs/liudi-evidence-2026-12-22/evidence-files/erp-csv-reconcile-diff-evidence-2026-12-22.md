# S4真功能交付证据（改向停预备循环）：ERP对账导入逐笔差异显示

- 状态：待指挥官验收，不自销账；本地样机，未部署、未接真账、金额全合成。
- 改向说明：停晨包/解锁集/零后悔预备循环，本件做用户能直接用的真功能——账簿CSV × 对账单CSV逐笔对账差异显示。

## 功能
- 输入：账簿CSV(ref,date,amount[,memo]) + 对账单CSV(同/中文表头单号,日期,金额,摘要)；引号字段、""转义、CRLF、金额千分位/货币符容错。
- 逐笔分类：matched一致 / amount-diff金额差 / date-diff日期差 / only-book账簿独有 / only-statement对账单独有 / duplicate-book|statement重复单号（不合并、逐名列）。
- 输出：逐笔差额、两边合计、净差、balanced判定、差异CSV导出串、16位指纹；容差参数 tolerance。
- 界面节：双CSV输入框（预填合成样例）+对账按钮+差异表真渲染+localStorage留痕。

## 实算（合成样例）
- 分类：matched 2 / amount-diff 1（A003差+20）/ date-diff 1（A005）/ only-book 1（A004 +99.99）/ only-statement 1（A006 −66）。
- 合计：账簿2249.49 / 对账单2195.50 / 净差+53.99，balanced=false。

## 实物（驾驶舱 files/）
- 核心 erp-csv-reconcile-diff-core.mjs 6,123B sha256 `7ed71091`
- 验证 verify-erp-csv-reconcile-diff.mjs 3,633B sha `5dbf3d99`：实跑三遍 15 pass / 0 fail；回归账簿CSV对账运行12/0、差异阈值14/0未破
- 界面节 erp-csv-reconcile-diff-section.html 3,939B sha `82e7dc26`，已追加进驾驶舱1处
- 守卫：追加前 chair-pre-append-guard.mjs erp-csv-reconcile-diff pass exit0；深查驾驶舱5,065,056B（并行增长报告时重数）、本节1处、重复元素id 0、坏锚点0、section 2846/2846平衡；改前快照 /tmp/s4-reconcile-diff-bak/

## 边界照实
synthetic=true、productionReady=false、ruling=null、executed=false；截图未做（装机须批准）。

## 待指挥官裁
逐笔差异口径验收、容差默认值、差异导出字段定版、与科目级勾稽（erp-ledger-csv-reconcile-run）并轨方式；P5凭证分档/P11对外开闸报James。
