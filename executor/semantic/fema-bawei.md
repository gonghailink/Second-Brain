# 八维判定 · FEMA OpenFEMA（第十五源）

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）
- 三角：官方 API 形态（www.fema.gov/api/open/v2）× 活源响应（HTTP 200，raw 1902B，metadata rundate=2026-12-24T22:02:09.641Z）× 前十四源基线（目录卡+条目档+读回同构）
- 真条目 5 条：DR-4967-NJ SEVERE STORMS（Monmouth/Cape May/Atlantic County，2026-12-02）、DR-4966-CO SEVERE STORMS/FLOODING（Montezuma/Rio Grande County，2026-12-01），灾号/州/类型/日期/标题/事件类型/指定区域齐全
- 缺信号明记：metadata.count=0 不是总数（该字段口径非 total，不作总数引用）；同一 disasterNumber 按 designatedArea 逐行展开，唯一键须用 femaDeclarationString+designatedArea；无逐条 licence 字段（源级美国政府公开数据）
- 面：全球数据灾害声明/应急管理面（与 USGS 地震面互补：USGS 是物理事件，FEMA 是行政声明）
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
