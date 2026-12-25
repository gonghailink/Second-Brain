# 备份异地计数口径修复真样本 (2026-12-25)

- 旧口径 bug 复现: 旧脚本字段 `copied_first_run` 每轮覆写, 首轮 {'site-a': 2, 'site-b': 2} -> 幂等重跑后 {'site-a': 0, 'site-b': 0}, 与旧 evidence.md「首轮 copied 2/2」打架 (旧 evidence.json 实为 0/0)。
- 修复口径: package_count=2 ( distinct 包 ) 与 expected_replica_copies=4 (包×站点) 分开; copied/skipped/repaired 逐轮分开记, 修复不算复制; restored_package_count=2 只数 distinct 包。
- append-only run-ledger.json 共 6 轮; first_run_copied={'site-a': 2, 'site-b': 2} 由 ledger[0] 派生, 后续轮次不覆写; cumulative_copied=4, cumulative_skipped_idempotent=12, cumulative_repaired=2。
- present_verified_replica_copies=4/4 逐份哈希对 registry; 两站 registry 逐字节一致; 只从 site-b 恢复逐包哈希一致。
- 检查 7/7 全 true; 独立读回 verify_readback.py 见 evidence.json 同目录。
- 诚实边界: 只本地双站点模拟, 未送 R2/真异地, 测试包真口令保留域, flips=false, sellable=0, 备份真数 0/4 未翻。入仓建议 `executor/backup/lake-offsite-counting-evidence.md` + 修复脚本同推。
