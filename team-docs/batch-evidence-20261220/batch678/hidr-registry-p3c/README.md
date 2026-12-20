# HIDR P3c 注册表登记（batch678/hidr-registry-p3c）

承 batch664 ctis3 落架 + batch646 P3c 审计销账，
注册表子源 `who-hidr` 原地更新。

- 正本 `batch485/registry-v5-switch/source-registry-v5.json`：
  287,429B sha256 `752ad006…` → **288,426B** sha256
  `5d29f48c…`（乐观锁校验旧哈希、备份
  `backup-pre-merge-source-registry-v5.json`、indent=1
  原格式保留）。
- who-hidr：`rows_total_registered` 13,365,511 →
  **13,811,426**（+ctis3 有效行 445,915）。
  shelf_detail 追加 batch664 条（1 集/xlsx
  68,991,741B/shelf 27,475,910B，22 指标与 ctis1/2
  交集 0、109 settings 无 China 明标）。
- **rep_gho skip_duplicate 明标不落**（batch646 实证
  917,763 行 100% 已在货架、effective_new_rows=0，
  不计行不冒充已落）。全集 63 集：已落 61 + skip 1 +
  rep_ghe_deaths_sex 空 gap 1。
- 计数不变 **83 源 / 26 边 / 炼金 7**；其余 82 源与边
  逐字未动（单测对备份比对）；许可 CC BY-NC-SA
  厂商付费排除不变。
- 测试 **8/8** 本席实跑，凭证扫描 0。

判定 **登记过**。待补：63 vs 65 差 2 对账、目录卡入
台账（脑嵌入阻断）、deaths_age/deaths_sex 上游修复
复探。未部署未接生产总线。
