# 八维判定 · 意义引擎第一百三十一源 data.gov.rw（卢旺达 Data Sharing Platform）

判定：**过真抓 / 待补交付；与第77源同门复探，不双计**

- 三角对账：①官方门真抓 `api.data.gov.rw/api/v1/datasets/public?limit=5&page=1` HTTP 200，raw 137543B sha256 `3ec095dd1dbe5a4f99d7dac6114ce8c68c4b327b7451ea82863c3ef8df2747bf`，totalItems=282，真条目 5（EICV7: Savings / EICV5 (VUP): Livestock (4) / Combined rate of unemployment and time-related underemployment (Quarterly) / EICV5 (VUP): VUP, Ubudehe, and RSSP Schemes (1) / Season A: Crop production，均为 PUBLIC、已发布、组织 National Institute of Statistics of Rwanda，CSV/JSON）；②门形互证：门户根 200/10,777B 为 JS 壳，CKAN 式 package_search 404，非公开 /datasets 401 须令牌，对照 example.com 200/577B、gov.rw 200/49,746B，证明出口活、公开门为自研 REST 非 CKAN；③基线：第77源同门 total 282、首5条 id/标题/downloadCount/updatedAt 全同，平台稳定未变，本格为复探不新增独立源，源计数不得按 131 双计。
- 缺信号明记：API payload 无 licence 字段，许可逐数据集 conditional 未核验；首5条全 NISR，其他部委覆盖未测；restricted 面未碰（401，保留域）；全量 282 只取首5，未全量拉取；raw 字节与第77源同为 137,543B 但 sha 不同（字段序/时间戳类差异未深究，不冒充逐字节同）。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻；源登记≠检索能力。补路：gw 注册/ingest 门开通后送目录卡+条目包并读回，重复卡除名口径交主席裁。
