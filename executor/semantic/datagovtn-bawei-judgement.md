# 八维判定 — 第八十六源 data.gov.tn（突尼斯国家开放数据门户）

判定：**待补**（官方门全断连，真条目 0；gw/阿拉丁送达亦待补）

## 三角对账
1. 一手探针：11 探针（data.gov.tn / www / opendata.gov.tn / registre.data.gov.tn 的 CKAN package_search/package_list、根路径、/fr/ 路径、http）全 RemoteDisconnected 无响应体；对照 tunisie.gov.tn 返回 200 / 53,774B，证明出口活、断连在门户侧。探针档 api-probe.json 1994B sha256 `d4d5d50b37b8…`。
2. 公开记录：OGP 突尼斯载明 data.gov.tn 为国家开放数据门户，2021 年政府令（Decree No.3 of 2021）框架下新版 2023-03 上线，e-Government Unit 与世界银行合作；OGP 评估载新版上线时 2,484 数据集 / 179 生产者 / 23 主题（2023 口径，不冒充现行数）；tndata 包载明官方 CKAN API 在 data.gov.tn/fr/。
3. 基线：前八十五源非洲面 za/eg/ng/ke/tz/bw/zm/ao/mz/et/ug 全断连同制，gh/rw/mu/na 真抓过；本源补突尼斯总索引面（北非/法语-阿拉伯语面）。

## 缺信号（本身即证据）
无真条目/total/组织数/licence 实测；断连只证明此出口此时门户不可达，不证明源永久下线（公开记录证明门户 2023 年在运）。合法门纪律：不绕墙、不伪装、不拿第三方镜像冒充官方条目。

## 补路
门户恢复后单发 fetch_true.py 补抓 CKAN package_search 首 5 条真条目，dataset id 作对齐硬键；法语/阿拉伯语元数据接全语言翻译网关。

诚实边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 executor/semantic/datagovtn-* 三件）。
