# 八维判定 · 意义引擎第六十五源 e-Gov Data Portal Japan

- 源：e-Govデータポータル（data.e-gov.go.jp，日本国家开放数据目录，CKAN 元数据 API）
- 官方门：`https://data.e-gov.go.jp/data/api/action/package_search?rows=5&sort=metadata_modified desc`（无密钥、描述性 UA；官方 API 指南明示元数据 API 任何人可自由利用、CKAN 标准接口、数据更新 API 不可用）
- 真抓：HTTP 200，数据集总数 18,979，真条目 5 条（2026-12-24/22 修改：個人情報保護委員会第381/375/376回会议资料 ×3 PDF、環境省サンゴ自然環境保全基礎調査、標準地域メッシュ5km；license_id 5/5 为 null）
- 探针：`organization_list` HTTP 200 共 27 个组织；`license_list` HTTP 200 共 14 种 licence；`/data/api/3/action/package_search` HTTP 200 同 count 18,979（/3 挂载亦通）；旧域 `data.go.jp` 直连断连（RemoteDisconnected，明记，现行官方门为 data.e-gov.go.jp）

## 判定：过 / 待补

- **过**：源可达、结构真——官方 CKAN 门三探针（package_search 200 × organization_list 200/27 × license_list 200/14）与 /api/3 同 count 互证，条目与 raw 逐条对版。
- **待补**：gw/阿拉丁送达、逐数据集 licence 核验（本片 license_id 全 null，须逐源查利用规约）、资源本体未抓。
- 三角：官方门实查 × 活源响应 × 前六十四源基线（CKAN 目录面与 data.gov.uk / Open Government Canada / GovData.de / dati.gov.it / data.overheid.nl 同构）。
- 缺信号明记：按 metadata_modified 排序首屏 5 条只出两组织（個人情報保護委員会 ×3 + 環境省 ×2），非日本代表样本；5/5 license_id/license_title 为 null，不可 blanket 声称开放 licence，逐数据集 conditional；资源格式含「ダウンロード不可」与复合串「json、csv、geojson」，格式字段口径不齐；只抓目录元数据未抓资源本体；count 须带抓取时点；日语标题未译；organization_list 只回 27 个组织（中央省厅口径），地方自治体数据不在此面。
- 本源补日本中央政府数据集总索引面（18,979 数据集/27 组织），dataset id/name 作对齐硬键、organization name（org_XXXX）作机构过滤键，与亚洲面既有源互补。

## 诚实边界

未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/egovjapan-*` 三件：catalogue-card/bawei-judgement/egovjapan-entries）。
