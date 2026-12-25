# 备份湖增量同步真跑 (2026-12-25)

- 源: 阿拉丁本地湖真文件 3 件 10117B 复制到 scratch src-lake(真湖未触碰,哈希对账 True),副本落本地 cold-replica
- 机制: sha256 清单差分增量——只拷新增/变更、传播删除、tmp+rename 原子落盘、逐轮 sync-ledger.json 记账
- 首轮全量: copied 3 / deleted 0 / unchanged 0,副本与源逐文件哈希一致
- 重跑幂等: copied 0 / deleted 0 / unchanged 3
- 增量轮(模拟次日采集:新增1+修改1+删除1,仅 scratch): copied 2 / deleted 1 / unchanged 1,副本与源一致
- 篡改自愈: 副本 entries.json 追加1字节被 sha 差分检出,重拷1件恢复一致
- 检查 9/9 全 true;独立读回 verify_readback.py 5/5 ALL PASS
- 诚实边界: 只本地副本,未送 R2 远程、无加密(加密在 lake 包/keep2 两格已证)、增量变更为 scratch 模拟非真实次日采集、删除传播无墓碑/保留期护栏生产须加;flips=false,sellable=0,备份真数 0/4 未翻。入仓建议 `executor/backup/lake-incremental-evidence.md`。
