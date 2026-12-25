# 八维判定 · 第150源 data.gov.cm（复探第115源）

判定：**待补**。官方门全断连，真条目 0，如实登记不冒充过；与第115源同门同 source_id，本格为复探，重复面明记不双计。

## 三角
- 一手探针：八探针（CKAN package_search/package_list/status_show、根路径、http、www、opendata.gov.cm、data.json，描述性 UA）全 RemoteDisconnected 无响应体；对照 example.com 200/577B、INS 喀麦隆 ins-cameroun.cm 200（读至 268,109B），证明出口活且喀麦隆统计面可达，断连在门户侧。不绕墙、不伪装、不拿 INS 统计面冒充官方总索引条目。
- 公开记录：承第115源登记，data.gov.cm 为喀麦隆开放数据门户面，只作门形佐证，不冒充真条目、不外推 licence；INS 为统计面非总索引。
- 基线：第115源同门全断连，及前149源非洲多源全断连同制。

## 缺信号
无真条目/total/组织数，断连只证明此出口此时不可达，不证明源永久下线，亦不证明该域名现为现行官方门，域名归属与门户定性待补核。本源补喀麦隆总索引面（中非/法语·英语面，fr/en 已在全语言网关）；源登记≠检索能力。

## 实物
- api-probe.json 1908B sha256 `355ab57f…`
- datagovcm-entries.json 105B，entries=[]、total=null 明记
- fetch_true.py 可复跑，门户恢复后 CKAN JSON 到手解析首5条

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻。
