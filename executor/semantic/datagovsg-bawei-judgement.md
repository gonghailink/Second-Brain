# 八维判定 · 意义引擎第六十八源 data.gov.sg

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓）
- 官方门：`api-production.data.gov.sg/v2/public/api/datasets?page=1`（v2 public API，描述性 UA，未送密钥）HTTP 200，总数 5,627、563 页（10/页），真条目 5 条（投入产出表主要投入/按种族热门运动/季度被裁员工/CPF 会员数/LASALLE·NAFA 招生毕业，CSV，机构为统计局×2/人力部/CPF/教育部）。
- 三角：官方门实查（v2 列表 200 × metadata 200 × datastore_search 200 total=6 × 旧 CKAN package_search 404/package_list 403）×活源响应×前六十七源基线。
- 缺信号：列表按 datasetId 序首屏非新加坡代表样本、5/5 CSV 同格式、只抓目录元数据未抓本体（datastore 仅探针 total=6 未入条目）、licence 为门户 Singapore Open Data Licence 条款口径逐数据集 conditional、count 须带抓取时点、x-api-key 提限/生产面未办（保留域）。
- 互补：补新加坡政府数据集总索引面，datasetId（d_…）作对齐硬键、managedByAgencyName 作机构过滤键，与 data.gov.in/data.go.kr/e-Gov Japan 亚洲目录面互补；datastore_search 本体面已探通，后续可作真条目本体抓取一路。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
