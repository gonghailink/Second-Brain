# 八维判定 · 第五十六源 data.europa.eu Hub-Search API

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐 distribution licence 核验、资源本体未抓）
- 三角：官方门实查（/search?filters=dataset HTTP 200 × filters=catalogue HTTP 200 count=216 × /datasets 无 catalogue 参数 HTTP 400 明记）× 活源响应（count=1,892,889，5 条真条目）× 前五十五源基线
- 基线对照：与 HDX/data.gov 同为数据集目录面；本源为欧盟官方门户聚合 216 个 catalogue、约 189 万数据集，补欧洲各国开放数据总索引面，dataset id/resource URI 可作对齐硬键，与 Eurostat（统计本体）互补
- 缺信号明记：无排序参数时首屏 5 条全为 data-gov-uk（gb）同一 catalogue，非欧洲代表样本；只抓目录元数据未抓 distribution 本体；1/5 条目 licence 为空不可 blanket 声称；count 须带抓取时点；title 多语言只取 en
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
