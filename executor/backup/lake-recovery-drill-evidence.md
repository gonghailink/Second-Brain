# 备份湖恢复演练真跑 (2026-12-25)

- 灾难模拟（scratch 主湖，真湖未触碰）：删 1 文件 + 篡改 1 文件，哈希差分检出 True
- 从冷副本恢复：3 文件逐哈希一致 True，RTO 23.82ms（本地小样本口径）
- 主湖全毁模拟：整目录删除后全量恢复逐哈希一致 True，RTO 3.85ms
- 加密包完整性：`lake-backup-2026-12-25-b16fd832b894.tar.gpg` 2800B sha256 与证据对版 True；测试口令未记录，本演练未解密，不冒充加密恢复已证
- 独立读回 verify_readback.py 8/8 ALL PASS
- 诚实边界：只本地冷副本恢复，未送 R2、真口令保留域、RTO 为 3 文件小样本非生产口径、flips=false、sellable=0、备份真数 0/4 未翻。入仓建议 `executor/backup/lake-recovery-drill-evidence.md`。
