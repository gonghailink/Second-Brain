# 八维判定 — 第九十一源 data.gov.ss（南苏丹开放数据面）

判定：**待补**（官方门全断连，真条目 0；gw/阿拉丁送达亦待补）

## 三角对账
1. 一手探针：7 探针（data.gov.ss 的 CKAN package_search/package_list、根路径、http、www、opendata.gov.ss、data.json，描述性 UA）全 RemoteDisconnected 无响应体；对照官方统计面 www.nbs.gov.ss 返回 200 / 185,502B，证明出口活、断连在门户侧。探针档 api-probe.json 1327B sha256 `04ed844b67d9…`。
2. 公开记录：检索未见 data.gov.ss 被载明为南苏丹国家开放数据门户；官方统计机构为 National Bureau of Statistics（NBS，www.nbs.gov.ss，2025 年升级官网）；2021 年 SDG 数据景观诊断载明该国无国家 SDG 监测框架、70% 以上指标无基线。域名归属与门户定性待补核，不拿 NBS/HDX/ReliefWeb 条目冒充本源官方条目。
3. 基线：前九十源非洲面多源全断连同制（za/eg/ng/ke/tz/bw/zm/ao/mz/et/ug/tn 等），gh/rw/mu/na 真抓过；本源补南苏丹总索引面（东非/英语面）。

## 缺信号（本身即证据）
无真条目/total/组织数/licence 实测；断连只证明此出口此时该域名不可达，不证明源永久不存在，亦不证明该域名曾为官方门户。合法门纪律：不绕墙、不伪装、不拿第三方镜像冒充官方条目。

## 补路
门户恢复或官方门定性核实后，单发 fetch_true.py 补抓 CKAN package_search 首 5 条真条目，dataset id 作对齐硬键；英语元数据接全语言翻译网关。

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 executor/semantic/datagovss-* 三件：catalogue-card/bawei-judgement/datagovss-entries）。
