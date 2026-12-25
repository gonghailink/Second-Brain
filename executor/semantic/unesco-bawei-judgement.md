# 八维判定 · UNESCO UIS Data API（第二十一源）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）

- 三角：官方 UIS Data API 文档（api.uis.unesco.org/api/public，无密钥公开门）× 活源响应 HTTP 200（版本端点 20261207-ffe9f8e4，2026-12-08 发布）× 前二十源基线（官方 API+目录卡+读回同形）。
- 真条目：指标 CR.1（初等教育完成率口径，定义端点名称待复核），USA/CHN/JPN/DEU/IND × 2020–2024 查询回 11 条：USA 2024=99.60、IND 2024=97.39、CHN 2020=99.19。
- 缺信号明记：DEU/JPN 在该指标该区间无记录回（缺失即证据，不补造）；CHN 仅 2020 一年；响应 indicatorMetadata 为空、无逐条 licence 字段，源级 CC BY-SA 4.0 署名（据 UIS API 文档）；magnitude/qualifier 全 null。
- 本源补全球数据教育面，与 WHO 健康、World Bank 人口、IMF/OECD 宏观互补。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
