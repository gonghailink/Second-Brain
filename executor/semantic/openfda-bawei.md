# 八维判定 · openFDA（第十四源）

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）
- 三角：官方 API 形态（api.fda.gov）× 活源响应（HTTP 200，raw 40996B，meta total=423，last_updated=2026-12-24）× 前十三源基线（目录卡+条目档+读回同构）
- 真条目 5 条：Low Dose Aspirin / Rapidol Aspirin / Aspirin Low Dose / Enteric Coated Aspirin / Aspirin Enteric Coated，id/set_id/厂商/剂型齐全
- 缺信号明记：响应带 disclaimer（勿据此作医疗决策、结果未验证）；无逐条 licence 字段（源级 license 链接在 meta）；effective_time 有未来日期（20260706）为标签生效日口径，非抓取错误
- 面：全球数据药品标签/监管面
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
