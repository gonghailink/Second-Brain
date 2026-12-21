# 驾驶舱图表推荐台证据 2026-12-22（S6 真功能，待指挥官验收，不自销账）

## 补的缺口
已有 chart-default-recommend 只吃结构化数据对象；用户手里是原始文本。本台吃原始录入：
粘贴 CSV/TSV/逐行（标签,值 / 日期,值 / x,y / 日期,开,高,低,收 / 纯数值）→
解析+列型推断+意图（自动/趋势/对比/占比/分布/关系）加权 → 推荐图型+3备选+
人话理由+数据警告。坏行逐行登记行号不静默吞；混格式/空/全坏 fail-closed 不编造。

## 实物（驾驶舱 files/）
- 核心 cockpit-chart-recommend-desk-core.mjs 6,719B sha256 ba1fbe3b（复用 rankCharts 十二图打分，意图加权叠加）
- 验证 verify-cockpit-chart-recommend-desk.mjs 3,737B sha 1e8d5bac：实跑三遍均 31 pass / 0 fail
  （五种行型解析、占比→环图/类目→柱状/日期趋势→折线/xy→散点/ohlc→蜡烛、意图加权真生效、
  负数占比/类目偏多/日期乱序/重复标签/坏行/点太少六类警告、混格式与坏意图拦截）
- 界面节 cockpit-chart-recommend-desk-section.html 2,450B sha a95c3023 已追加进驾驶舱1处，
  真输入框+意图下拉+按钮+localStorage；追加前 chair-pre-append-guard pass exit 0
- 深查驾驶舱 5,118,493B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0
- 改前快照 /tmp/s6-chartdesk-bak/

## 回归如实登记
verify-chart-default-recommend 现 57/1，红在 no dup ids：其正则 ` id="` 扫到 JS 模板串，
与深查元素口径 duplicateElementIds=0 不一致；非本件引入（本件追加前已红），不改原件垫绿，待口径裁定。

## 边界照实
productionReady=false、ruling=null、executed=false；本地样机未部署；截图未做（装机须批准）。
界面节内联 JS 为简化镜像（标签/日期/xy），完整五型解析以核心为准。

## 待指挥官裁
意图加权分值口径、界面节接核心真模块方式、旧回归 dup-ids 口径统一。
