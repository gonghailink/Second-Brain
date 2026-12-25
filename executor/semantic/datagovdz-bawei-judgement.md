# 八维判定 — 第八十七源 data.gov.dz（阿尔及利亚开放数据门户 tasked 域名）

判定：**待补**（官方门全断连，真条目 0；gw/阿拉丁送达亦待补）

## 三角对账
1. 一手探针：9 探针（data.gov.dz/www/opendata.gov.dz 的 CKAN package_search/package_list、根路径、/fr/、http + ons.dz、premier-ministre.gov.dz 对照）全 RemoteDisconnected 无响应体；非 .dz 对照 example.com 200/577B、data.govmu.org CKAN 200/4,534B，证明出口活、断连在 .dz 侧。探针档 api-probe.json。
2. 公开记录：多源载明阿尔及利亚无中央开放数据门户、data.gov.dz 不可用（dev.to GeoAlgeria 作者、algeriatech.news 开放数据赤字分析：无摩洛哥 data.gov.ma/突尼斯 data.gov.tn 等价物，政府数据散在各部 PDF、ONS ons.dz 为主要统计面）；亦有目录站把 data.gov.dz 列为门户，口径冲突明记，不冒充官方门已证。
3. 基线：前八十六源非洲面 za/eg/ng/ke/tz/bw/zm/ao/mz/et/ug/tn 全断连同制，gh/rw/mu/na 真抓过；本源补阿尔及利亚总索引面（北非/法语-阿拉伯语面，58 wilaya 行政面）。

## 缺信号（本身即证据）
无真条目/total/组织数/licence 实测；断连只证明此出口此时 .dz 不可达，结合公开记录「无中央门户」更像门尚未建/已停，而非单纯故障，不证明源永久不存在。合法门纪律：不绕墙、不伪装、不拿第三方聚合（GeoAlgeria 等）冒充官方条目。

## 补路
门户建成/恢复后单发 fetch_true.py 补抓 CKAN package_search 首 5 条真条目，dataset id 作对齐硬键，wilaya_code 作行政对齐键；法语/阿拉伯语元数据接全语言翻译网关。

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 executor/semantic/datagovdz-* 三件）。
