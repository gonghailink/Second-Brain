# 八维判定 · 第210源 data.gov.rw（卢旺达 Data Sharing Platform）

判定：**过真抓 / 待补交付**。只本地，未部署、未推仓、未送 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。

## 三角
1. 真抓：官方 API `api.data.gov.rw/api/v1/datasets/public?limit=5&page=1` 200/137,543B，真条目 5、total=282，样本 EICV7: Savings、EICV5 (VUP): Livestock (4) 等，classification=PUBLIC、isPublished=true；根路径 data.gov.rw 200/10,777B（Data Sharing Platform 前端），对照 example.com 200/577B、statistics.gov.rw 200/282,844B，出口活。
2. 门形：CKAN 三探针（package_search/package_list/status_show）全 404/8,301B，www 与 opendata.gov.rw 断连，data.json 200/10,622B 为前端壳——现行官方门非 CKAN，是自研 API 面，不拿 CKAN 形冒充、不绕墙不伪装。
3. 基线：第77/131/179/200源同门同 source_id，本格为复探，total 同为 282、首5条同名，重复面明记不双计；raw sha 与前探不同（响应含 timestamp），不冒充逐字同。

## 缺信号
无 licence 字段样本，逐数据集 conditional 未核验不外推；账号/密钥保留未办；未送 gw/阿拉丁、无交付读回，链未闭环不销账。本源补卢旺达总索引面（东非，en/fr 已在全语言网关，rw 未入）；源登记≠检索能力。
