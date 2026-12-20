# 源注册表二（batch265，2026-12-20）

承 batch244 注册表 64 源单一真相，本线升级 v2：**69 源 / 13 边 / 炼金七指标入册**，
测试 8/8 过（本席实跑，首跑一红为审计词表漏「明标」，修后全绿）。
冲突宪法不变：八维仲裁在引擎之上，指标/原文不冒充八维判定；新源先过冲突审计。

## sem-* 五 ID 拆分
聚合 `semantic-legal` 拆为 `sem-cn-tax / sem-us-labor / sem-cn-court /
sem-us-housing / sem-cn-health`（batch245 proposed_id 落地，各带官方入口、
三坐标、真卡字数、split_from）。父聚合保留历史指针并标
`deprecated_aggregate_do_not_mount_new`，新挂载禁用。us-labor 独立 ID
防误挂 bls-bea（DOL≠BLS）。long-en 真卡标 FAR 等价待核暂挂聚合，
**不在本批五 ID 内，不冒充已拆**；eu-trade/long-cn 仍同机构直挂
（eu-sanctions/gov-policy-cn，真卡 9/9）。

## wave2c / wave3 状态回填
- wave2c：bis-tc 增 DSR 3,036 行、bis-ids-sec 7,457 行且入口更正
  WS_DEBT_SEC2_PUB、ilo 5,866 行、sec-edgar 937 行+accn 连接键。
- wave3：wto/eia 免费钥匙只登记不注册（凭证纪律）、iea/iata 付费参考
  不采、ecmwf CDS 目录 148 落架（再分析非观测分标）、wipo/itu 探查登记。
  零捏造数据行。

## 炼金七指标入册
`alchemy_indicators` 七条（债务集中/贸易镜像/粮食覆盖/制裁暴露/
航道×粮食/债务×制裁/人口×就业）：分量 registry_id 全实存（审计断言）、
口径冲突标签、锚点、SLA、免费/会员/厂商切分。指标是证据非判定。

## 新鲜度 SLA 全册（此前 sla_days 全 null）
按频率定版：日/实时 2 日、周 10、月 45、季 120、年 400、版本面 180
（复核周期）；PortWatch 特例 12 日（源滞后 7–9 日实证）。warn=75% SLA；
超 SLA 标 stale 降置信+观势明标 vintage，不藏不填零；缺失=grey。
`freshness_status()` 四态 fresh/aging/stale/grey_missing 单测覆盖。
试行参数，2026-12-25 对账。

## 待补
目录卡入台账 5356d4c6（脑嵌入 HTTP400 阻断备稿不冒充）、long-en 等价
核定后议拆、sem-eu-trade/sem-long-cn 是否独立 ID、SLA 真节律挂载与
stale 告警通道、货架入仓、观势真接线、生产时点属掌舵人保留。
未部署未接生产总线，D1 只目录卡+热聚合待预算。
