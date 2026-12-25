# 备份 lake 包 keep2 轮转真跑 (2026-12-25)

- 源: 阿拉丁本地湖真文件 3 件 10117B
- 打包: 连续 5 代确定性 tar (mtime=0, backup-manifest.json 逐文件 sha256 + generation 序号), gpg AES256 对称, 测试口令进程内生成不记录
- g001 `lake-backup-2026-12-25-g001-680c45f890b9.tar.gpg` 2693B sha256 `438dfe1b7f7c753e640c7ccc64e630c8f9a31a5595c98c3bfc3592c2fd3bf4dd` state=deleted
- g002 `lake-backup-2026-12-25-g002-64df7d690812.tar.gpg` 2694B sha256 `0fbd98d8b2a57a5da4a5eebed544dad99af48b4df6f15f441b72f2b6048bc465` state=deleted
- g003 `lake-backup-2026-12-25-g003-704ae9e6364b.tar.gpg` 2694B sha256 `be745d0654494ee850013ad9a74d61f12fca7b92351d00da2381064099ba9a74` state=deleted
- g004 `lake-backup-2026-12-25-g004-de7263b28a78.tar.gpg` 2695B sha256 `bb31008fdb0b81d292f8c4f5deec52dbb5943b1f9bfbf57d5e00af35c07d6bfe` state=present
- g005 `lake-backup-2026-12-25-g005-6e4832911ea7.tar.gpg` 2695B sha256 `71775261eee4dda16f4924dfd8133f3504614588819e208d2d386b4645bcd9bc` state=present
- 轮转1: 删 ['lake-backup-2026-12-25-g001-680c45f890b9.tar.gpg', 'lake-backup-2026-12-25-g002-64df7d690812.tar.gpg'] 留 ['lake-backup-2026-12-25-g003-704ae9e6364b.tar.gpg', 'lake-backup-2026-12-25-g004-de7263b28a78.tar.gpg']
- 轮转2: 删 ['lake-backup-2026-12-25-g003-704ae9e6364b.tar.gpg'] 留 ['lake-backup-2026-12-25-g004-de7263b28a78.tar.gpg', 'lake-backup-2026-12-25-g005-6e4832911ea7.tar.gpg']
- 检查: {"four_generations_made_and_verified": true, "foreign_file_aborts_zero_delete": true, "first_rotation_deletes_g1_g2_keeps_g3_g4": true, "rollover_deletes_g3_keeps_g4_g5": true, "idempotent_rerun_zero_delete": true, "kept_packages_decrypt_and_match_manifest": true, "wrong_passphrase_rejected": true, "cold_store_exactly_keep2": true, "previous_lake_package_untouched": true}
- 护栏: 异名文件触发中止零删除; 待删包先解密验 tar/manifest 才删; 上一格 lake 包只读哈希对账未触碰
- 诚实边界: 只本地专用冷仓; 5 代为同一次运行内对同一湖快照连续打包(非跨日节奏, 序号为排序权威); 未送 R2 远程, 真口令保留域, 测试口令不记录故包不可作生产恢复件; flips=false, sellable=0, 备份真数 0/4 未翻。入仓建议 `executor/backup/lake-keep2-evidence.md`。
