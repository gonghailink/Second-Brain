# S4真功能交付：ERP科目余额表（停预备循环，待指挥官验收，不自销账）

合成金额，本地样机，未部署、未接真账。

## 真功能
- 科目汇总：期初借/贷 + 本期借/贷发生 -> 期末借/贷与方向，五类科目（资产/费用借方正常，负债/权益/收入贷方正常）。
- 借贷平衡校验三道：期初、本期、期末各自借=贷才算 balanced。
- 异常方向标记：期末方向与科目正常方向相反逐名列 abnormalCodes。
- 校验拒收：坏科目编码、坏类型、负数、期初双边、凭证字段、重复科目。
- CSV导出含合计行；界面节真按钮+localStorage。

## 实算（合成样本6科目）
- 期初借55000=贷55000；本期借38000=贷38000；期末借71000=贷71000；balanced=true；异常0。
- 库存现金期末借6000，短期借款期末贷25000，资产类期末借61000。

## 实物（驾驶舱 files/）
- 核心 erp-account-balance-sheet-core.mjs 4346B sha256 190e8e31
- 生成器 erp-account-balance-sheet-plan.mjs 504B；方案件 erp-account-balance-sheet-2026-12-22.json 3111B sha 5287b2c7；CSV 534B
- 验证 verify-erp-account-balance-sheet.mjs：两遍 24 pass / 0 fail
- 界面节 erp-account-balance-sheet-section.html 965B 已追加驾驶舱1处；守卫 pass exit0；深查重复元素id 0、坏锚点0（驾驶舱并行增长，报告时重数）
- 改前快照 /tmp/s4-bal-bak/

## 边界
ruling=null、executed=false、productionReady=false、synthetic=true；截图未做（装机须批准）。

待指挥官裁：科目编码规则与五类口径确认、异常方向处置、真账接入时点；P5凭证分档/P11对外开闸报James。
