# 八维判定 · 意义引擎第六十二源 dati.gov.it

- 源：dati.gov.it 意大利国家开放数据目录（CKAN，挂载于 `/opendata`，DCAT-AP_IT）
- 官方门：`https://www.dati.gov.it/opendata/api/3/action/package_search?rows=5&sort=metadata_modified desc`（无密钥、描述性 UA）
- 真抓：HTTP 200，数据集总数 77,778，真条目 5 条（2026-12-24 修改，均为 Consorzio Universitario Piceno 教育类数据集，licence=CC BY 4.0）
- 探针：根路径 `/api/3/action/package_search` HTTP 404（门户 HTML 壳，API 实际挂 `/opendata` 下，明记）；`status_show` HTTP 200（site_title=Dati Gov IT）；`organization_list` HTTP 200，共 491 个发布组织

## 判定：过 / 待补

- **过**：源可达、结构真——官方 CKAN 门三探针（package_search 200 × organization_list 200/491 × status_show 200）与根路径 404 互证挂载位置，条目与 raw 逐条对版。
- **待补**：gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓。
- 三角：官方门实查 × 活源响应 × 前六十一源基线（CKAN 目录面与 data.gov.uk / Open Government Canada / GovData.de 同构）。
- 缺信号明记：按 metadata_modified 排序首屏 5 条全同一组织同批教育数据集，非意大利代表样本；只抓目录元数据未抓资源本体；count 须带抓取时点；意大利语标题未译；license_id 字段为全称字符串形态，逐数据集 conditional，不可 blanket 声称全站 CC BY。
- 本源补意大利各级政府数据集总索引面（77,778 数据集 / 491 组织），dataset id/name 作对齐硬键、organization name 作机构过滤键，与 data.europa.eu 意大利 catalogue 镜像面互补、由此直插源头。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/datigovit-*` 三件：catalogue-card/bawei-judgement/datigovit-entries）。
