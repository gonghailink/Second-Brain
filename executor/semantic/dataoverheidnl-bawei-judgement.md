# 八维判定 · 意义引擎第六十四源 data.overheid.nl

- 源：data.overheid.nl 荷兰国家开放数据目录（CKAN，挂载于 `/data`）
- 官方门：`https://data.overheid.nl/data/api/3/action/package_search?rows=5&sort=metadata_modified desc`（无密钥、描述性 UA；官方 API 页明示门户信息可按 CC-0 复用）
- 真抓：HTTP 200，数据集总数 20,850，真条目 5 条（2026-12-24 修改，均为 Gemeente Breda 市政数据集，license_title=CC-0 (1.0)）
- 探针：根路径 `/api/3/action/package_search` HTTP 404（API 实际挂 `/data/api/3` 下，明记）；`status_show` HTTP 200（site_title=DONL Dataset Store）；`organization_list` HTTP 200，共 33 个组织

## 判定：过 / 待补

- **过**：源可达、结构真——官方 CKAN 门三探针（package_search 200 × organization_list 200/33 × status_show 200）与根路径 404 互证挂载位置，条目与 raw 逐条对版。
- **待补**：gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓。
- 三角：官方门实查 × 活源响应 × 前六十三源基线（CKAN 目录面与 data.gov.uk / Open Government Canada / GovData.de / dati.gov.it 同构）。
- 缺信号明记：按 metadata_modified 排序首屏 5 条全同一市政组织同批数据集，非荷兰代表样本；organization_list 只回 33 个组织，明显不是全部数据持有者口径，机构过滤须另核 publisher 字段；只抓目录元数据未抓资源本体；count 须带抓取时点；荷兰语标题未译；license_id 为 CC0 deed URL 形态，逐数据集 conditional，不可 blanket 声称全站数据本体 CC0。
- 本源补荷兰各级政府数据集总索引面（20,850 数据集），dataset id/name 作对齐硬键、organization name 作机构过滤键，与 data.europa.eu 荷兰 catalogue 镜像面互补、由此直插源头。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/dataoverheidnl-*` 三件：catalogue-card/bawei-judgement/dataoverheidnl-entries）。
