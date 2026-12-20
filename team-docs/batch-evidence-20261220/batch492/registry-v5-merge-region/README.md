# 注册表 v5 合并地域归轮 patch（batch492/registry-v5-merge-region）

判定**过**（patch 已合并入 v5 正本，本件测试 6/6、消费者回归全绿，本席实跑）。

## 合并内容
- 正本 `batch485/registry-v5-switch/source-registry-v5.json` 更新为
  **225,329B**，sha256 `d8337526…ee4cf4`（合并前 208,300B `157b7053…`，
  快照 `backup-pre-merge/` 可回滚）；本件 `source-registry-v5-merged.json`
  与正本逐字全等（测试守）。
- batch483 `registry-region-patch.json` 82 源全部落入
  `sources[].collection.region_assignment`，pending 字符串残留 0；
  每源带 region/hq/primary_round/primary_round_cst/mode/fallback_3round_cst。
  分布 R1 亚洲 15 / R2 欧洲 37 / R3 美东 27 / R4 美西 1 / 全球·聚合 2。
- patch 原以 v4 为底（乐观锁 sha 为 v4）；v5 源 id 集与 patch 逐一对齐、
  82 源 region_assignment 均为 pending，合并脚本以 id 集+pending 状态
  复核替代过期哈希，不盲套。
- 除 region_assignment 与 merge-gap 登记外，其余字段逐字不变（测试守）：
  `merge_gaps_batch481` 摘除「地域逐源归轮pending」半句（slim 清单待补保留），
  新增 `merge_gaps_batch492` 登记本次合并；合并幂等。

## 验证
- 本件测试 6/6；`registry2_audit.load()` 读正本 audit 过（82/25/7）。
- 回归全绿：registry2 8/8、v5-switch 4/4、alchemy 10/10、vendor 9/9、
  guanshi 10/10、assign_regions 6/6。凭证扫描 0 命中。

待补：逐源实际发布时间点火后实测校准；slim 逐件验清单与六弟回执；
目录卡入台账 5356d4c6 待 embedding 恢复。未部署未点火未接生产总线。
