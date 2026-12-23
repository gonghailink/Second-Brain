# HIDR P2 登记（batch559/hidr-registry-p2）

承 batch539 注册待补「P2 落架 batch517 完成后再登记行数」销账；
P2 落架 batch517 + 独立核查 batch551 均已过。分类：阿拉丁采集源。

## 合并实数（2026-12-20）
- 注册表 v5 正本 `batch485/registry-v5-switch/source-registry-v5.json`
  284,565B sha256 `6e08d12f…` → **285,225B sha256 `de620dd2…`**；
  合并前快照同目录可回滚，乐观锁（who-hidr 须仍 P2 未登记态、
  counts 83/26/7）守，防并行线重复登记。
- **计数不变 83 源 / 26 边 / 炼金 7**：只更新 `who-hidr` 条目，
  其余 82 源与全部边逐字不变（单测守）。
- P2 登记实数与 batch517 manifest 一手对平才合并：**31 集 /
  7,488,395 行**、xlsx 855,681,332B、shelf 271,436,136B；
  逐集求和与总数全等，31/31 下载字节与元数据对平无空文件 gap，
  审计分标 collect_new 22 / collect_disagg_only 9。
  batch551 已独立流式复算行数与 sha256 全等，本登记承其核查。
- `rows_total_registered` 938,465（P1）→ **8,426,860**（P1+P2）；
  existing_status/shelf/shelf_detail 的「在制未完」口径已改已落架，
  gaps 中 P2 在制一条已销。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO 不变：`paid_api_eligible=false`
  fail-closed，全表付费合格仍 **25**，who-hidr 不进厂商付费面；
  商业许可属保留域。
- disagg_only 九集同源 overlap 注记不变，禁冒充独立互证；
  外部源集非 WHO 官方估计，禁与 GHO 主码静默合并。

## 判定
**P2 登记过**（83/26/7 不变、P2 实数对平、许可 fail-closed、
测试 8/8 本席实跑、凭证扫描 0）/ **待补**：P3 大集价值审计后
落架、rep_ghe_deaths_sex 上游空文件复探（P1 遗留）、63 vs 65
差 2 对账、目录卡入台账 5356d4c6（脑嵌入阻断）、货架入仓/
观势真接线。未部署未接生产总线。
