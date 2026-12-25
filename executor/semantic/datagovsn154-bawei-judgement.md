# 八维判定 · 第154源 data.gov.sn（复探第96源）

判定：**待补**。官方门全断连，真条目 0，如实登记不冒充过；与第96源同门同 source_id，本格为复探，重复面明记不双计。

## 三角
- 一手探针：八探针（CKAN package_search/package_list/status_show、根路径、http、www、opendata.gov.sn、data.json，描述性 UA）全 RemoteDisconnected 无响应体；对照 example.com 200/577B 证明出口活，ANSD www.ansd.sn 证书校验失败、www.gouv.sn 同断连，断连在门户/政府面侧。不绕墙、不伪装、不拿 ANSD 统计面冒充官方总索引条目。
- 公开记录：检索未见 data.gov.sn 被载明为塞内加尔国家开放数据门户；公开面为 ANSD 统计机构、ANADS 微数据目录（anads.ansd.sn）与 AfDB 支持的 Open Data Platform/StatSenegal，均为统计/微数据面非国家总索引，不冒充、不外推 licence。承第96源登记同口径。
- 基线：第96源同门全断连，及前153源非洲多源全断连同制。

## 缺信号
无真条目/total/组织数，断连只证明此出口此时不可达，不证明源永久下线，亦不证明该域名曾为现行官方门，域名归属与门户定性待补核。本源补塞内加尔总索引面（西非/法语面，fr 已在全语言网关，沃洛夫语 wo 未入）；源登记≠检索能力。

## 实物
- api-probe.json 1919B sha256 `6fd49c61…`
- datagovsn-entries.json 174B，entries=[]、total=null 明记
- fetch_true.py 可复跑，门户恢复后 CKAN JSON 到手解析首5条

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻。
