# 八维判定 · 第164源 data.gov.gm（冈比亚，复探第108源）
判定：**待补**
- 三角一（真抓）：十一探针——data.gov.gm 的 CKAN package_search/package_list/status_show、根路径、http、data.json 六路全 **200/459B 同一 HTML 壳**（title=Insightdb，SPA 前端，任意路由回退同一壳，非 JSON 无条目）；www.data.gov.gm 证书校验失败；opendata.gov.gm、data.gouv.gm、opendata.gouv.gm 全断连；公开 JS 载 API 基址 manage.gov.gm/api（Keycloak Bearer 鉴权面），该基址 GET 回 404 JSON，未带凭证探鉴权端点。对照 example.com 200/577B 证明出口活；www.gov.gm、gbos.gov.gm 同断连。不绕墙、不伪装、不拿 GBoS 统计面/第三方聚合冒充官方总索引条目。
- 三角二（公开记录）：承第108源登记，冈比亚《Government Open Data Strategy 2024–2027》明载无政府开放数据门户供检索；今 data.gov.gm 已有 Insightdb 前端壳，是门户建设中的新信号，但公开面无目录条目、数据 API 呈鉴权形态，不冒充已开放总索引，不外推 licence。
- 三角三（基线）：第108源同门当时全 TLS 超时，今壳已上线、条目仍 0，变化明记；前163源非洲多源断连/停放同制。本源补冈比亚总索引面（西非/英语面，en 已在全语言网关，曼丁卡语等本地语未入）。
- 缺信号：无真条目/total/组织数；壳上线只证明前端存在，不证明公开目录已开放，亦不证明 licence 与公开读政策。重复面明记不双计。
- 边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻；源登记≠检索能力。
