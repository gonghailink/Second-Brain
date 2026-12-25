# 备份湖墓碑保留期护栏真跑 (2026-12-25)

- 补增量同步诚实边界「删除传播无墓碑/保留期护栏」:源删除不再硬删副本,移入 tombstones/ 带元数据(rel/sha256/bytes/deleted_at/retention_until/retention_days=30/run),保留期内可恢复,过期才 purge。
- 大删熔断:单轮拟删 >50% 副本文件或源为空而副本非空,拒绝删除并记账 blocked_mass_delete,副本原样保留(防误 wipe)。
- 真跑 12/12:首轮拷3;删1墓碑化非硬删;重跑幂等无重复墓碑;保留期内恢复哈希一致;再删再墓碑;过期前 purge 保留;过期后恢复拒绝 retention_expired;过期后 purge 删文件+元数据;源全 wipe 被熔断副本2件完好;真湖未触碰;账本5轮。
- 时钟注入确定性测保留期(30天),非真实等待30天。
- 实物 lake_tombstone_sync.py 7856B sha256 434fedfb…ef69a;evidence.json 2847B;sync-ledger.json 1542B;独立读回 verify_readback.py 5/5 ALL PASS。
- 诚实边界:只本地 scratch,未送 R2、无加密(另格已证)、保留期/熔断阈值为配置先验未疗效学习、墓碑与副本同盘非异地、恢复无审批流;flips=false,sellable=0,备份真数 0/4 未翻。入仓建议 `executor/backup/lake-tombstone-evidence.md`。
