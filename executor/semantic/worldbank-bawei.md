# 八维判定 · World Bank 第十一源真抓 2026-12-25

判定：**过（源可达/结构真）/ 待补（gw/阿拉丁送达、逐指标 licence 复核）**

- 三角对账：官方 API 文档（datahelpdesk.worldbank.org，v2、无需 key、format=json、per_page/date 形态）× 活源响应（HTTP 200，meta total=25、sourceid=2、lastupdated=2026-12-16）× 前十源基线（官方门+目录卡+读回同形态）。
- 基线对照：5 国 × 2020–2024 = 25 条，value 全非空；中国 2024 与美国 2024 量级与常识基线一致（十亿级/三亿级），无数量级漂移。
- 缺信号即证据：响应无逐条 licence 字段（licence 在源级条款 CC-BY-4.0，须署名）；unit/obs_status 为空字符串为该指标常态，非抓取错误。
- 数带标签：entries=25（5 国×5 年）、raw 5022B sha256 7bb0841cf563…、entries 档 7533B。
- 缺什么：未送 gw 总线/阿拉丁、未部署、真数未翻——链未闭环不销账。
- 下一步：gw/阿拉丁送达读回后才可销账；扩指标（GDP/贫困）同门复制。
