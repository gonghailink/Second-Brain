# 八维判定 data.gov.et / Ethiopia Open Data 第一百三十四源（复探）

判定：**待补**（官方门全断连，真条目 0，如实登记不冒充过）

- 重复面：本目录此前已登记同源（旧编号第八十四源判定），本格为当前序列第 134 源复探，同 source_id `data-gov-et-ethiopia-open-data`，不双计为两个独立门户，源数口径交主席裁。
- 三角：八探针实查（data.gov.et CKAN package_search/package_list/status_show、根路径、http、www、opendata.gov.et、data.json 全 RemoteDisconnected 无响应体；对照 example.com 200/577B、埃塞统计局 ess.gov.et 200、ethiopia.gov.et 200/118,858B，证明出口活且 .gov.et 政府面可达，断连在门户侧。不绕墙、不伪装、不拿 ESS 统计面条目冒充官方总索引条目）× 公开记录（承前登记：EEITI 开放数据政策载 Data.gov.et 为埃塞俄比亚政府开放数据官网；世界银行 P156400 载国家开放数据门户 2016 年上线；第三方目录镜像载 www.data.gov.et/dataset/ 形 CKAN 条目页，只作门形佐证、不冒充官方条目、不外推 licence）× 前一百三十三源基线（非洲多源全断连同制，与旧第八十四源同门全断连互证）。
- 缺信号：无真条目/total/组织数；断连只证明此出口此时不可达，不证明源永久下线。许可逐数据集未核验，公开读预期未核验，账号/密钥保留未办。
- 检索面：补埃塞俄比亚政府数据集总索引面（东非/阿姆哈拉语·英语面，am 未入全语言网关）；源登记≠检索能力，未接 gw/阿拉丁、未跨源检索前不冒充检索已强。门户恢复后 dataset id/name 作对齐硬键，fetch_true.py 可复跑解析首 5 条。
- 证据：api-probe.json 1,887B sha256 89146bce…82a8；datagovet-entries.json 192B，entries=[]、total=null 明记。
- 边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻——链未闭环不销账。
