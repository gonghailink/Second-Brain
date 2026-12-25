# 八维判定 · 第六十源 GovData.de CKAN API

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐资源 licence 核验、资源本体未抓）
- 三角：官方门实查（package_search HTTP 200 × organization_list HTTP 200 共 77 个组织 × status_show HTTP 200 site_title=GovData）× 活源响应（count=175,401，5 条真条目）× 前五十九源基线
- 基线对照：与 HDX/data.gov/data.europa.eu/data.gov.uk/Open Government Canada 同为数据集目录面；本源为德国联邦官方开放数据门户 GovData 的 CKAN 本体（DCAT-AP.de 收割面），补德国各级政府数据集总索引面，dataset id/name 可作对齐硬键、organization_name 作机构过滤键；data.europa.eu 的德国 catalogue 镜像面由此直插源头，与 ECB/Eurostat 等欧洲面互补
- 缺信号明记：按 metadata_modified desc 首屏 5 条全为 mcloud 收割的地理空间数据集（NRW 化肥条例区、Wattenmeer 特殊使用区、基尔游艇港、Erkrath 园林古迹×2），非德国代表样本；CKAN license_id 5/5 为空，licence 只在逐资源 DCAT 字段（dl-zero-de/2.0、other-closed、geonutz、"须与数据所有者协商"并存），逐资源 conditional、不可 blanket 声称开放；只抓目录元数据未抓 resource 本体；count 须带抓取时点；标题为德语面未译
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
