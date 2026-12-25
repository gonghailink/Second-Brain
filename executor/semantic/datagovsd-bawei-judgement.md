# 八维判定 — 第九十源 data.gov.sd（苏丹开放数据面）

判定：**待补**（官方门全断连，真条目 0；gw/阿拉丁送达亦待补）

## 三角对账
1. 一手探针：7 探针（data.gov.sd / www / opendata.gov.sd 的 CKAN package_search/package_list、根路径、/en/ 路径、http）全 RemoteDisconnected 无响应体；对照 www.sudan.gov.sd 返回 200 / 117,244B，证明出口活、断连在门户侧。探针档 api-probe.json 1,541B sha256 `e862aa96a25e…`。
2. 公开记录：检索未见 data.gov.sd 被载明为苏丹国家开放数据门户；Wikipedia 开放政府数据站点清单载苏丹门户为 sudan.opendataforafrica.org（非洲开发银行 / Code for Africa 平台，非 gov.sd 官方门，不冒充本源条目）；官方统计面为中央统计局 CBS 与 SudanInfo/Data For All SDG 平台。域名归属与门户定性明记待补核。
3. 基线：前八十九源非洲面多源全断连同制（za/eg/ng/ke/tz/bw/zm/ao/mz/et/ug/tn），gh/rw/mu/na 真抓过；本源补苏丹总索引面（北非/东非、阿拉伯语面）。

## 缺信号（本身即证据）
无真条目/total/组织数/licence 实测；断连只证明此出口此时门户不可达，不证明源永久下线，亦不证明 data.gov.sd 曾为在运官方门。合法门纪律：不绕墙、不伪装、不拿第三方聚合平台（opendataforafrica/HDX 等）冒充官方条目。

## 补路
门户恢复或官方门定性核实后单发 fetch_true.py 补抓 CKAN package_search 首 5 条真条目，dataset id 作对齐硬键；阿拉伯语/英语元数据接全语言翻译网关（ar 已在网关内）。

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 executor/semantic/datagovsd-* 三件：catalogue-card/bawei-judgement/datagovsd-entries）；源登记≠检索能力，未接 gw/阿拉丁不冒充检索已强。
