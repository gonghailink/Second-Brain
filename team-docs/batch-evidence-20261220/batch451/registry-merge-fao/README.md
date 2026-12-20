# 注册表合并FAO patch(batch451,2026-12-20)

判定:**合并过 / v3落盘,正本切换待主会话**(batch265 v2不覆盖,可逆)。

承 batch450 对齐稿,合并入注册表出 **v3:74源/17边/炼金七指标**
(v2为69/13/7)。`merge_fao.py` 实跑:audit过
`{sources:74, edges:17, alchemy:7}`;测试 **7/7过**;回归
batch265 test_registry2 **8/8**、batch450 test_fao_registry **4/4**+
audit零错(rows_total 16842/scanned 23032629),均本席实跑。

合并纪律:
- **乐观锁**:patch.parent_before 与现行 fao 逐字相等才合(实证相等),
  漂移/重复合并断言拒收,单测覆盖。
- 父级 fao 入口 fenixservices(死,HTTP521)→ bulks-faostat 五包 zip;
  children 五子源登记;FFPI 冻结 csv 禁作现行保留 gap。
- 子源规范化:patch 子源缺审计要求的 freshness/freshness_sla 结构,
  合并时补齐(warn=75% SLA:CPI月45d/余年400d),原字段全保留
  (行数/双哈希/口径标签);五包落架合计 **16,842行**对平。
- 新增边4:usda→fao-production、un-comtrade→fao-trade(镜像禁混)、
  价格→CPI、CPI→平减(同机构分工禁混);端点全实存断言。
- v2 原件 sha256 `92288d63…` 合并前后不变;v3 106,829B
  sha256 `f395d722…`。

待补:主会话裁 v3 切正本(消费者改指 v3 或覆盖 v2 路径)、目录卡入
台账5356d4c6待embedding、FFPI现行入口、全量扩采预算、观势真接线。
未部署未接生产总线。
