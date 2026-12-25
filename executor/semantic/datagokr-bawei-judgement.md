# 八维判定 · 意义引擎第六十六源 data.go.kr（韩国公共数据门户）

- 源：data.go.kr 공공데이터포털（韩国国家开放数据门户）
- 官方门：`https://www.data.go.kr/tcs/dss/selectDataSetList.do?dType=FILE&keyword=&sort=date&currentPage=1&perPage=5`（官方公开目录列表面，无密钥、描述性 UA）；OpenAPI 数据面 `apis.data.go.kr` 须 serviceKey，探针明记、密钥申请属保留域只登记不擅办
- 真抓：HTTP 200，目录总数 377,840（文件数据 91,203 / 开放 API 12,167 / 关联数据 261,399），真条目 5 条（2026-12-24 修改：邮票发行年别现状 PDF、京畿道高阳市工厂登记 CSV、世宗市市内巴士路线 CSV、全北益山市呼叫出租车 CSV、金浦城市管理公社体育设施 XLSX；licence 列表面未示、条目保留 null）
- 探针：`apis.data.go.kr` 气象厅短期预报 API 无 serviceKey HTTP 401 `SERVICE_KEY_IS_NULL`（returnReasonCode 20）；门户首页 HTTP 200

## 判定：过 / 待补

- **过**：源可达、结构真——官方目录面 200 真条目 5 条与 raw 逐条对版（id/标题在原文），总数与分型计数同页互证；密钥门 401 探针证明 OpenAPI 面须 serviceKey，非绕路可得。
- **待补**：gw/阿拉丁送达、serviceKey 申请（保留域）后取 OpenAPI 实时数据面、逐数据集 licence（公共누리类型在详情面）核验、资源本体未抓。
- 三角：官方门实查（目录 200 × OpenAPI 401 × 首页 200）× 活源响应 × 前六十五源基线（国家目录面与 data.gov.uk / e-Gov Japan / GovData.de 同构；本源非 CKAN、为门户列表 HTML 面，结构化程度弱于 CKAN API）。
- 缺信号明记：按 sort=date 首屏 5 条为当日修改批（地方自治体 3/5），非韩国代表样本；列表面无 licence 字段，5/5 licence=null 不可 blanket 声称开放，逐数据集 conditional；只抓目录元数据未抓资源本体与详情面；count 须带抓取时点，分型计数与总数差额（标准数据集面）未单列核；韩语标题未译；摘要截断 300 字。
- 本源补韩国政府数据集总索引面（377,840 总目录/91,203 文件数据/12,167 开放 API），dataset id 作对齐硬键、provider/分类作机构过滤键，与 e-Gov Japan 亚洲目录面互补。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/datagokr-*` 三件：catalogue-card/bawei-judgement/datagokr-entries）。
