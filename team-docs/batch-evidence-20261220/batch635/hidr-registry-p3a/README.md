# HIDR P3a 注册进注册表（batch635/hidr-registry-p3a）

承 batch586 P3a 落架待补「注册表 P3a 行数登记（有效行口径）」销账
（P1 batch501、P2 batch517、注册 batch539/559、P3 审计 batch579）。

## 注册实数（2026-12-20 一手对平 batch586 manifest）
- 正本 `batch485/registry-v5-switch/source-registry-v5.json`：
  285,225B sha256 `de620dd2…863c95` → **286,627B sha256 `5ffc1d56…57f92`**，
  乐观锁（who-hidr 须 P3a 未登记态）+ 合并前快照
  `backup-pre-merge-source-registry-v5.json`（285,225B）可回滚。
- 只更新 `who-hidr` 条目：计数 **83/26/7 不变**，其余 82 源与 26 边
  逐字未动（单测对快照断言）；许可 CC BY-NC-SA 3.0 IGO
  `paid_api_eligible=false` fail-closed 不变，付费 eligible 仍 **25**。
- `rows_total_registered` **8,426,860 → 10,322,145**（+有效新行
  1,895,285）。P3a 总行 2,398,215 中 rep_ghe_deaths_age 502,930 行
  与 daly_age 上游内容全同，**不计有效行**，shelf_detail 双口径明标
  （rows 2,398,215 / effective_new_rows 1,895,285），死亡率年龄面
  实际未取得入 gaps。shelf_detail 有效行求和 = rows_total_registered 对平。
- manifest 一手核：5 集逐集求和行/xlsx 282,298,781B/shelf
  116,567,254B 全等，5/5 字节对平，重复集恰 1。

## 判定
**注册过**，测试 **6/6** 本席实跑 + batch548 注册表83 回归 6/6
（83/26 eligible25），凭证扫描 0。
待补：P3b 5 集落架、P3c ctis3 + rep_gho 先查重、
deaths_age/deaths_sex 上游修复复探、目录卡入台账（脑嵌入阻断）、
63 vs 65 差 2。未部署未接生产总线。
