# 八维判定 · 意义引擎第六十七源 data.gov.in（印度开放政府数据平台 OGD）

- 源：data.gov.in Open Government Data Platform India（印度国家开放数据门户，NIC/MeitY）
- 官方门：`https://api.data.gov.in/lists?format=json&notfilters[source]=visualize.data.gov.in&filters[active]=1&offset=0&sort[updated]=desc&limit=5`（官方公开目录列表面，无密钥、描述性 UA；active=1 且排除 visualize 样本源、按 updated 降序）；资源数据面 `api.data.gov.in/resource/{id}` 须 api-key，探针明记、密钥申请属保留域只登记不擅办
- 真抓：HTTP 200，过滤后目录总数 162,245（无过滤 lists total=289,678），真条目 5 条（2026-12-25T03:00–03:30Z 更新：Surat 婚姻登记、LGD 子区/邦目录、实时空气质量指数 AQI、Mandi 农产品日价；带 org/org_type/sector/catalog_uuid/字段 schema，licence 列表面未示、条目保留 null）
- 探针：资源面无 api-key HTTP 400 `Authorization field missing`；无过滤 lists HTTP 200 total=289,678；门户 `/catalogs` 脚本探针 HTTP 200（同日早探曾 403/断连，门户面不稳，以 API 目录面为准）；`api.data.gov.in/catalogs` HTTP 404（无此路径）

## 判定：过 / 待补

- **过**：源可达、结构真——官方目录面 200 真条目 5 条与 raw 逐条对版（id/标题/更新时点在原文），过滤总数与无过滤总数双探互证口径差；密钥门 400 探针证明资源本体须 api-key，非绕路可得。
- **待补**：gw/阿拉丁送达、api-key 申请（保留域）后取资源数据本体面、逐数据集 licence（GODL-India/逐数据集条款在详情面）核验、资源本体未抓。
- 三角：官方门实查（目录 200 × 资源 400 × 无过滤 total 200 × 门户 200/早探 403）× 活源响应 × 前六十六源基线（国家目录面与 data.go.kr / e-Gov Japan / data.gov.uk 同构；本源非 CKAN、为 OGD lists JSON 面，带字段 schema，结构化强于 HTML 列表面）。
- 缺信号明记：按 updated 降序首屏 5 条为高频更新源（Mandi 日价/AQI 实时/LGD 目录/婚姻登记），非印度代表样本；列表面无 licence 字段，5/5 licence=null 不可 blanket 声称开放，逐数据集 conditional；只抓目录元数据与字段 schema，未抓资源本体；count 须带抓取时点，过滤口径（active=1、排除 visualize 样本）与无过滤总数差额含 inactive/样本/catalog/restricted，未逐项拆核；raw 原文含源端 target_bucket 内部字段，条目档已排除不转载；标题为英文原文未译。
- 本源补印度政府资源总索引面（162,245 active 资源/289,678 无过滤总目录），resource id（index_name）作对齐硬键、org/sector 作机构与领域过滤键、catalog_uuid 作目录归组键，与 data.go.kr/e-Gov Japan 亚洲目录面互补；Mandi/AQI 两条为高频物理/市场量，后续可作假数据照真一路（须 api-key 后）。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/datagovin-*` 三件：catalogue-card/bawei-judgement/datagovin-entries）。
