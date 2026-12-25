# 八维判定 · 第九十五源 data.gov.ci / data.gouv.ci（科特迪瓦）

判定：**过（官方门真条目）/ 待补（gw·阿拉丁送达）**

## 三角对账
1. tasked 域名实探：data.gov.ci 七探针（CKAN package_search/package_list、根路径、http、www、opendata.gov.ci、data.json，描述性 UA）全 RemoteDisconnected 无响应体；对照 www.gouv.ci 200/5,396B、data.gouv.ci 200/112,667B，证明出口活、断连在 tasked 域名侧。不绕墙、不伪装、不拿镜像冒充。
2. 官方门实抓：data.gouv.ci 首页自称「Portail officiel des données ouvertes」、og:url=https://data.gouv.ci、页脚链 GOUV.CI/DATA.GOUV.CI；数据集页内嵌 href 指向 https://data.gouv.ci/data-fair/api/v1/datasets/<slug>，官方 API 门由此实证，非猜测。data-fair API v1 公开读无钥 HTTP200。
3. 基线对照：前九十四源非洲多源全断连同制（gh/rw/mu/na/ma/ly 真抓过）；本源补科特迪瓦总索引面（西非/法语面，fr 已在全语言网关内）。

## 真条目与污染面（缺信号明记）
- 未过滤 count=589，但首列为 Koumoul 参考集（法国 covoiturage/population 等，owner=Koumoul）——平台共享面污染，不可冒充科特迪瓦条目。
- owner=organization:HAbYP_-xC（data354-CI）过滤后 count=261，真条目 5：渔业进口、森林经营周界、林业副产品、粮食不安全比例、木材月度加工；id+slug 硬键齐，license 样本全 Licence Ouverte 2.0（逐数据集 conditional，不外推全量），updatedAt 至 2026-10。
- 只取首 5 条；261 全量未抓；data.gov.ci 断连只证明此出口此时不可达，不证明域名永久不存在。

## 诚实边界
未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推。源登记≠检索能力，不冒充检索已强。
