# HIDR P3b 注册表登记（batch641/hidr-registry-p3b）

承 batch613 P3b 落架销账，注册表子源 `who-hidr` 原地更新。

- 正本 `batch485/registry-v5-switch/source-registry-v5.json`：
  286,627B sha256 `5ffc1d56…` → **287,429B** sha256 `752ad006…`
  （乐观锁校验旧哈希、备份 `backup-pre-merge-source-registry-v5.json`、
  indent=1 原格式保留；首版 indent=2 漂移已回滚重做）。
- who-hidr：`rows_total_registered` 10,322,145 → **13,365,511**
  （+P3b 3,043,366 有效行；P3a 重复 502,930 仍不计有效）。
  shelf_detail 追加 batch613 条（5 集/xlsx 320,690,824B/
  shelf 88,608,962B，gho_ncd disagg_only、gdl 零重叠注记），
  existing_status/shelf 同步 P3b 已采、P3c 待落。
- 计数不变 **83 源 / 26 边 / 炼金 7**；其余 82 源与边逐字未动
  （单测对备份比对）；许可 CC BY-NC-SA 厂商付费排除不变。
- 测试 **8/8** 本席实跑，凭证扫描 0。

判定 **登记过**。待补：P3c ctis3 + rep_gho 逐指标查重、
63 vs 65 差 2 对账、目录卡入台账（脑嵌入阻断）、
deaths_age/deaths_sex 上游修复复探。未部署未接生产总线。
