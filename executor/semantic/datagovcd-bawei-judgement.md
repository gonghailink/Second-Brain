# 八维判定 — 第112源 data.gov.cd（刚果民主共和国）

判定：**待补**。真条目 0，不冒充过。

## 三角对账
1. 一手探针：tasked 域名 7 探针（CKAN package_search/package_list、根路径、http、www、opendata.gov.cd、data.json）全 RemoteDisconnected 或读超时，无响应体；法语候选 data.gouv.cd（udata API+根路径）、opendata.gouv.cd 3 探针同样断连。探针档 api-probe.json 2572B sha256 `a7c5400d7b38…`；条目档 datagovcd-entries.json 239B，entries=[]、total=null 明记。
2. 对照：example.com 200/577B 证明出口活；ins-rdc.org（INS 官方统计面）回 HTTP 403 可达但不绕墙、不伪装浏览器 UA。断连在门户侧，非出口故障。
3. 公开记录：检索未见 data.gov.cd 被载明为刚果（金）国家开放数据门户；官方统计面为 INS（ins-rdc.org），统计面非政府数据总索引，不冒充、不外推 licence。第三方 OSINT 清单提及 “DRC Open Data Portal” 未给出可核验官方域名，不采为定性。注意勿与刚果共和国（.cg，INS-Congo/Open Data Platform）混淆——同名 INS、不同国家。
4. 基线：前111源非洲多源全断连/停放同制，本源同型。

## 缺信号（本身即证据）
无真条目、total、组织数、licence 样本。断连/超时只证明此出口此时不可达，不证明源永久下线，亦不证明 data.gov.cd 曾为官方门；域名归属与门户定性待补核。

## 定位
补刚果（金）总索引面（中非法语面，fr 已在全语言网关内）。源登记≠检索能力；未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻，链未闭环不销账。fetch_true.py 可复跑，门户恢复后 CKAN/udata JSON 到手自动解析首5条。
