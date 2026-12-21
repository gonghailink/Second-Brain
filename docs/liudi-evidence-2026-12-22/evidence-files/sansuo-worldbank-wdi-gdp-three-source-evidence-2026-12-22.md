# S3 采集真源三源横咬证据包（停刷模板后首件，待指挥官验收，不自销账）

选源：83源之一 World Bank WDI，指标 NY.GDP.MKTP.CD GDP（current US$）。
不首抓、不付费、不写新方法闸；只核公开资料。

## 三腿
- **官方腿（世行 DataBank 元数据）**：现价美元、年频、1960–2025、聚合 gap-filled total、SNA 2008/1993、许可 CC BY-4.0；上游为各国官方统计/央行 + OECD 国民账户 + 世行估计。官方自述局限：各国定义方法不同、标准与执行有差距、非正规经济难测。
  出处：https://databank.worldbank.org/metadataglossary/world-development-indicators/series/NY.GDP.MKTP.CD/~/~/~/home
- **独立腿（IMF WEO 2025年10月）**：197 经济体，研究部与地区部维护；美元 GDP 由本币按 WEO 汇率假设换算；2025–26 为估计/预测，数据截至 2025-09-30。
  出处：https://www.imf.org/-/media/files/publications/weo/2025/october/english/statsappendix.pdf
  **诚实标注：半独立**——IMF 与世行同吃各国官方国民账户上游，分歧主要来自换算汇率/估计/版本时点，同向不等于双证，分歧不许平均。
- **分母/版本腿**：现价美元 GDP 无人口分母，换算用单年官方汇率（少数替代因子），汇率波动直接进数值；人均须另接人口分母单独登记；区域总计含填补，缺报不是零；WDI 季刷新带 lastupdated 戳、整段历史可修订，引用须带版本日期；WEO 半年版与 WDI 时点错位，同年分歧先查版本。

## 三锁现状（如实）
半锁：官方面与分母/版本面公开资料齐，独立腿半独立；未首抓、未逐国登记换算因子与人口分母版本前不称三锁齐，不入湖不点火。全局完整三锁仍 0/17 类，83 源本地登记仍 0/83（本包是证据核查，不冒充登记）。

## 实物
- 证据包 JSON：sansuo-worldbank-wdi-gdp-three-source-evidence-2026-12-22.json（sha256 24bb4e9f…）
- 校验：verify-sansuo-worldbank-wdi-gdp-three-source.mjs 实跑 10 pass / 0 fail（sha256 c370af4c…）

## 待指挥官裁
是否以 WDI 为首个真源试点；首抓范围与版本钉法（lastupdated 入账）；首抓前逐国登记换算因子与人口分母版本；与 IMF WEO 同年对照表在首抓获批后做、分歧逐项归因。
