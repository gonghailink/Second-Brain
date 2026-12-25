# 八维判定 · 第179源 data.gov.rw（2026-12-25）

判定：**过真抓 / 待补交付**。与第77源、第131源同门同 source_id，本格为复探，重复面明记不双计。

## 三角
- 官方门真抓：十二探针。tasked 域 CKAN 三路全 404（非 CKAN 门形）、根路径与 http 根 200/10,777B（题名 Data Sharing Platform 的 Next 前端壳）、data.json 200/10,622B 回 HTML 非 JSON、www 与 opendata.gov.rw 全断连；官方门 `api.data.gov.rw/api/v1/datasets/public?limit=5&page=1` **HTTP 200/137,543B**，真条目 5、totalItems=282、totalPages=57。对照 example.com 200/577B 证明出口活，statistics.gov.rw 断连只作对照缺信号，不冒充条目。不绕墙、不伪装、描述性 UA。
- 基线对照：第131源同门 total 282、首5条 id 与条目逐项全同、raw 同为 137,543B（sha 不同，响应含 timestamp）；平台稳定，无新增条目信号。样本全 PUBLIC、isPublished=true、组织 National Institute of Statistics of Rwanda、下载格式 csv/json。
- 缺信号明记：未送 gw 总线/阿拉丁、无交付读回；licence 样本无字段，逐数据集 conditional 未核验不外推；全量只取首5条；账号/密钥保留未办。源登记≠检索能力。

## 定位
补卢旺达总索引面（东非/英语·法语·基尼亚卢旺达语面，en/fr 已在全语言网关，rw 待核入册）。price=null、sellable=0、未部署、真数未翻，链未闭环不销账。
