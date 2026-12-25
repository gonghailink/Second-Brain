# 八维判定 · 第五十七源 data.gov.uk CKAN API

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓）
- 三角：官方门实查（package_search HTTP 200 × organization_list HTTP 200 共 1,044 个组织 × status_show HTTP 403 明记）× 活源响应（count=61,995，5 条真条目）× 前五十六源基线
- 基线对照：与 HDX/data.gov/data.europa.eu 同为数据集目录面；本源为英国官方开放数据门户 CKAN 本体（data.europa.eu 首屏 5 条正是 data-gov-uk catalogue 的镜像面，本格直插源头），补英国政府数据集总索引面，dataset name/id 可作对齐硬键，与 Companies House（公司本体）互补
- 缺信号明记：按 metadata_modified desc 首屏 5 条全为 Crown Commercial Service 同批采购公告数据集，非英国代表样本；5/5 条目 license_id 为空不可 blanket 声称 OGL；只抓目录元数据未抓 resource 本体；count 须带抓取时点；status_show 403 只证明该探针门未取到数、不证明源不可达
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
