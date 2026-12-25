# 八维判定 — 第一百五十三源 data.gov.ci（复探第95源）

判定：**过真抓 / 待补交付**。与第95源同门同 source_id，本格为复探，重复面明记不双计。

三角：
1. tasked 域 data.gov.ci 七探针全 RemoteDisconnected（CKAN package_search/package_list、根、http、www、opendata、data.json），无响应体；不绕墙、不伪装。
2. 官方门 data.gouv.ci（data-fair/Koumoul API v1）HTTP200 真条目 5、owner 过滤 total=261（organization:HAbYP_-xC data354-CI）；门户根 200/112,667B、www.gouv.ci 200/5,396B、未过滤 datasets 200/71,818B 作对照，证明出口活、断连在 tasked 域侧。未过滤 count 含 Koumoul 法国参考数据集，必须 owner 过滤，不冒充全量。
3. 第95源基线：total 261、首5条同、api-raw.json 5,755B sha256 逐字节相同（b2e37396…），api-probe.json 亦逐字节相同，平台稳定无新增信号。

样本 licence Licence Ouverte / Open Licence 2.0，逐数据集 conditional，不外推全量。法语面 fr 已在全语言网关。

缺信号：未送 gw 总线/阿拉丁、无交付读回；tasked 域域名归属待补核；全量只取首5条。源登记≠检索能力。

诚实边界：只本地，未部署、未推仓，price=null、sellable=0、真数未翻。
