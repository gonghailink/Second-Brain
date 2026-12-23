# batch554 D1 写放大治（LIUDI202612200076 异常转报处置）

判定：**异常属实、非失控、治理方案备齐待裁部署**。写数越的是升级预警线
（总 10,000 / gw 8,500），不是生存线：硬上限 100,000/日只用 13.8%。

## 实数（带标签）
- 六弟信 LIUDI076（CF GraphQL，约 18:45 CST）：总写 13,544，gonghai-gw
  13,401（98.9%），为昨日 gw 5,269 的 2.54 倍；语句级 api_key_request_logs
  INSERT 7,909 写/719 次（约 59%），cron 约 4,155（cron_run_logs INSERT
  2,876 + cron_jobs UPDATE 678+601），api_keys last_used_at UPDATE 843，
  mesh 约 294。语句汇总 13,318 vs 库级 13,544 差 1.7%，拆分仅参考。
- 指挥官席一手复核（d1_usage_check.py，约 19:10 CST）：总写 13,799/100,000
  （13.8%），gw 13,655，second-brain-db 144，aladdin-db 0；总读
  1,987,903/5,000,000（39.8%），gw 读 1,623,322。与六弟数对平且仍在涨，
  非误报。
- 跳升归因：719 次日志插入是调用量本身涨（今日团队全速+探针），
  每插入写数稳定，非死循环刷写。条件风险：若 2.54 倍/日持续，两日后
  约 86,458 逼近 90,000 熔断——这是条件推算非预测，须明日日结验趋势。

## 根因（代码实查）
1. api_key_request_logs 挂 15 个索引（迁移 grep：baseline 9 + route
   surface/pool/target 3 + ingress 1 + provider 1 + utc 表达式 1，无 DROP）。
   理论每插入 16 写（1 行+15 索引），实测 11.00 写/次
   （7,909/719），差额口径未明不编造；每索引实测均摊约 479 写/日。
2. last_used_at 每调用无条件 UPDATE（critical-writes.impl.ts:194），
   而 oauth_access_tokens 已有 5 分钟节流同款先例（repository.ts:489）。
3. cron 每点火 3 写：claim UPDATE + last_status UPDATE + 日志 INSERT；
   cron_run_logs 生产双重复索引（batch411 实锤），插入实际 3 写/条，
   推算约 959 条/日。
4. 高频成功 cron 日志占 cron_run_logs 92%（batch411，brain-announce 类）。

## 治理（patch-prep.md，全部备稿未部署）
- A last_used 节流 5 分钟：省约 700/日（估算），零语义风险。
- B 删 cron 重复索引：省约 959/日（推算），删前查生产 sqlite_master。
- C last_status 条件更新：省至多 601/日。
- D 日志索引瘦身候选 7 个（ingress/surface/pool/target/charged×2/key_status，
  admin 查询面无对应筛选参数 grep 实证；charged 须先查计费聚合面）：
  删 5 个省约 2,397/日（实测均摊推算）。不盲砍，逐个查查询计划后裁。
- E 高频成功日志降采样：再省至多约 2,800/日，语义变更保留域裁。
- A+B+C+D 合计约 4,656/日，gw 写 13,401→约 8,745，逼近 8,500 升级线；
  加 E 稳回线下。部署后以次日日结实数验收，不以补丁落地冒充治愈。

## 待裁/待补
- 部署时点与 D 删哪几个、E 是否做：指挥官裁（生产变更）。
- 生产索引清单与查询计划一手核（sqlite_master 只读查，读成本小）。
- 明日日结验 2.54 倍是单日跳升还是趋势；读面 last_seen/integrations
  大头另线（六弟信读 1.92M 为平日 3.47 倍）。
- aladdin-db 读骤降、写 0：今日未点火已另线核（20:00 自点火待验），
  不在此件重复归因。
