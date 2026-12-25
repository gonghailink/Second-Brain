# 八维判定 · 第121源 data.gov.bw（博茨瓦纳）

判定：**待补**。官方门全断连，真条目 0，如实登记不冒充过。

## 三角
- 一手探针：data.gov.bw CKAN package_search/package_list、根路径、http、www、opendata.gov.bw、data.json 七探针全 RemoteDisconnected 无响应体；www.gov.bw 同断连。对照 example.com 200/577B、Statistics Botswana statsbots.org.bw 200/196,283B，证明出口活、断连在 gov.bw 侧。不绕墙、不伪装、不拿统计门条目冒充国家开放数据总索引。
- 公开记录：检索未见 data.gov.bw 被载明为博茨瓦纳国家开放数据门户；官方统计面为 Statistics Botswana，其站载 Data Portal（微数据/聚合数据平台、元数据与 web services），为统计面非总索引，不冒充、不外推 licence。
- 基线：前120源非洲多源全断连同制；本源补博茨瓦纳总索引面（南部非洲/英语·茨瓦纳语面，en 已在全语言网关，tn 未入）。

## 缺信号
无真条目/total/组织数。断连只证明此出口此时 gov.bw 不可达，不证明源永久下线，亦不证明 data.gov.bw 曾为现行官方门；域名归属与门户定性待补核。源登记≠检索能力。

## 实物
- api-probe.json 2214B sha256 24c83dcaccc4619a233d0e97837b45409f173847dac39a505f1eb2ed0f29be4e
- datagovbw-entries.json 179B entries=[] total=null 明记
- fetch_true.py 可复跑，门户恢复后 CKAN JSON 到手解析首5条

## 边界
未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻。
