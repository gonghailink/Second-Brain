# 八维判定 · 第五十八源 Open Government Canada CKAN API

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓）
- 三角：官方门实查（package_search HTTP 200 × organization_list HTTP 200 共 354 个组织 × status_show HTTP 200）× 活源响应（count=48,624，5 条真条目）× 前五十七源基线
- 基线对照：与 HDX/data.gov/data.europa.eu/data.gov.uk 同为数据集目录面；本源为加拿大联邦官方开放数据门户 CKAN 本体，补加拿大政府数据集总索引面，dataset id（name 同为 UUID 形态）可作对齐硬键、organization_name（tsb-bst/ic/tbs-sct）作机构过滤键，与 Census/GeoNames 等北美面互补
- 缺信号明记：按 metadata_modified desc 首屏 5 条中 3 条为 Treasury Board 同批主动披露/分析数据集，非加拿大代表样本；5/5 条目 license_id=ca-ogl-lgo（Open Government Licence - Canada）但仍逐数据集 conditional、不可 blanket 声称全站同 licence；只抓目录元数据未抓 resource 本体；count 须带抓取时点；tags 全空、双语标题只取英文面，法语面未入条目
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
