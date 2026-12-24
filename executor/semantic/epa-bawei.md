# 八维判定 · EPA Envirofacts API（第十七源）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）

- 三角：EPA Envirofacts 官方 REST 形态 × 活源响应（HTTP 200，TRI_FACILITY 5 条真设施）× 前十六源基线（官方门/目录卡/原始字节/sha 同形）。
- 缺信号明记：响应含联系人字段（本批全 null，条目档已剔除联系字段只留设施面）；无逐条 licence 字段（源级美国政府公开数据署名请求）；ROWS 分页无 total 计数。
- 本源补全球数据环境/污染设施面，与 FEMA 灾害、USGS 地震互补。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻，链未闭环不销账。
