# 八维判定 · 第101源 Benin open data（data.gov.bj / data.gouv.bj）
判定：**待补**
- 三角一（真抓）：tasked 域名 data.gov.bj 七探针（CKAN package_search/package_list、根路径、http、www、opendata.gov.bj、data.json）全 RemoteDisconnected 无响应体；官方候选 data.gouv.bj/opendata.gouv.bj 五探针（udata datasets/根路径/site）同样全断连，真条目 0；对照 example.com 200/577B、www.gouv.bj 200（政府门活）、instad.bj 503，证明出口活、断连在门户侧。不绕墙、不伪装、不拿第三方聚合冒充官方条目。
- 三角二（公开记录）：2025 年世界银行/政府 SIG 任务记录载 data.gouv.bj 为贝宁国家开放数据门户、由 ASIN 运营；近期公开盘点载 data.gouv.bj 平台 down 且禁止自动采集（手动下载）、INStaD 目录 404/维护中，与本次全断连+instad 503 互证；Open Data for Africa（非洲开发银行）贝宁面 1,107 数据集为第三方托管面，非 gov.bj 官方门不冒充、不外推 licence。
- 三角三（基线）：前一百源非洲多断连、gh/rw/mu/na/ma/ly/ci/tg 真抓过；本源补贝宁总索引面（西非法语面），门形未核验不混登记。
- 缺信号：无真条目/total/组织数；断连只证明此出口此时不可达，不证明源永久下线，亦不证明 data.gov.bj 曾为官方门（官方名为 data.gouv.bj）；licence 逐数据集 conditional 未核验。
- 边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻；源登记≠检索能力。
