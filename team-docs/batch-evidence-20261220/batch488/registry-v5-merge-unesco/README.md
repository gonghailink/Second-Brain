# 注册表 v5 合并 UNESCO 补丁（batch488/registry-v5-merge-unesco）

判定**过**（补丁已合并入 v5 正本，测试 6/6 本席实跑，消费者回归全绿）。

## 合并内容
- 正本 `batch485/registry-v5-switch/source-registry-v5.json` 更新为
  **208,300B**，sha256 `157b7053…ffb2b1b`（合并前 204,739B `b9de25f7…`，
  快照在 `backup-pre-merge/` 可回滚）；本件
  `source-registry-v5-merged.json` 与正本逐字全等（cmp 实证）。
- UNESCO 条目以 batch479 patch.after 为底：dataset 增「+SDG4全集+教师性别」、
  coverage 436-446 geo/2000-2026、shelf 四件合计 **430,315 行**、
  结构化 `rows_total=430315 / indicators_collected=114 / shelf_detail 四件
  （67,591+155,123+104,343+103,258 行、12+26+55+21 指标，测试复算对平）/
  gaps 5 条`、conflict_check/calibre 扩写（WDI/SDG 数据库转载不作独立互证、
  GPIA 禁重算、熟练度禁同考合并、FTP/TRTP 分母禁混算）。
- 冲突处置两处：patch 的旧 `collection_schedule` 不回潮，保留 v5
  `collection`（慢道官方日历、采集档/降轮口径）；`existing_status`
  保留 v5 详细行数版（after 简版的超集）。
- `merge_gaps_batch481` 摘除 batch479 未入册一条，新增
  `merge_gaps_batch488` 登记本次合并；其余 81 源/25 边/炼金 7/
  collection_policy 逐字不变（测试守），合并幂等。

## 验证
- 本件测试 6/6；`registry2_audit.load()` 读正本 audit 过（82/25/7）。
- 回归全绿：registry2 8/8、v5-switch 4/4、alchemy 10/10、
  vendor 9/9、guanshi 10/10。
- 凭证扫描仅描述性「部分要token」字样，无值。

待补：目录卡入台账 5356d4c6 待 embedding 恢复；货架入仓/观势真接线/
年节律未挂载；WHC 403 等 gaps 已入册。未部署未接生产总线。
