# 八维判定 · 意义引擎第七十七源 data.gov.rw（卢旺达 Data Sharing Platform）

判定：**过（官方门真条目）/ 待补（gw·阿拉丁送达）**

- 三角对账：①官方门真抓 `api.data.gov.rw/api/v1/datasets/public?limit=5&page=1` HTTP 200，raw 137,543B，totalItems=282、totalPages=57，真条目 5（EICV7: Savings / EICV5 (VUP): Livestock (4) / Combined rate of unemployment and time-related underemployment (Quarterly) / EICV5 (VUP): VUP, Ubudehe, and RSSP Schemes (1) / Season A: Crop production，均为 PUBLIC、已发布、组织 National Institute of Statistics of Rwanda，CSV/JSON 可下载）；②公开记录互证：门户自述 open data assets 可直接下载或经 API 使用、restricted 须批准申请，公开镜像记录 NISR 数据集 cc-by-4.0 与 `api.data.gov.rw/api/v1/datasets/public/{id}/download?format=csv` 下载门，与真抓 id/组织口径一致；③前七十六源基线：非洲面此前南非/埃及/尼日利亚/肯尼亚/坦桑尼亚官方门全断连或 404，本源是东非首个真条目到手的国家总索引面，门形为自研 REST（非 CKAN，CKAN 式路径 404、门户为 JS 壳、非公开 /datasets 401 须令牌）。
- 基线/新鲜度：条目 updatedAt 2026-12-10 至 2026-12-23，平台活、持续更新；downloadCount 有真数（36/6/0/7/11）。
- 缺信号明记：API payload 无 licence 字段，cc-by-4.0 只见公开镜像记录，许可逐数据集 conditional 未核验；组织面首 5 条全 NISR，其他部委覆盖未测；restricted 面未碰（须批准，保留域）；全量 282 条只取首 5，未全量拉取。
- 对齐硬键：dataset id（UUID）+ tableName + schemaName，入湖后作去重/增量键；分页 limit/page 口径明确，可增量巡检 totalItems 变化。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻；源登记≠检索能力，未接 gw/阿拉丁不冒充检索已强。补路：gw 注册/ingest 门开通后送目录卡+条目包并读回。
