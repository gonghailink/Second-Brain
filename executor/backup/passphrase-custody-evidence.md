# 备份口令保管模拟真跑 (2026-12-25)

补真缺口:加密恢复已证管线通,但口令怎样保管(单人持有=单点丢失/泄漏)未演练。本格模拟保管协议,真口令保管属掌舵人保留域未碰。

- 方案:Shamir 3-of-5(GF(256) 自实现)分片随机测试口令,5 份分存 custodian-1..5 目录、文件 mode 600,带校验和;口令本体只在进程内存,经 fd 传 gpg,永不写盘
- 源:阿拉丁本地湖真文件 3 件,确定性 tar 20480B sha256 `5e2c5efcb67770ddc02afb76182a788dd92f5c3fee82d12be724a56eda0049cb`
- gen1 包 cold-store/lake-backup-gen1.tar.gpg 2582B sha256 `dcb1847be5aa50293bee598d83fc0470562b1e0278c48910d69ac63182cd75a8`
- below_threshold_refused: True
- threshold_reconstruct_match: True
- gen1_decrypt_tar_match: True
- tampered_share_detected: True
- recover_excluding_tampered: True
- recover_one_custodian_lost: True
- old_shares_fail_on_rotated_package: True
- gen2_recovery_tar_match: True
- restored_files_match_manifest: True
- share_files_mode_600: True
- passphrases_absent_from_disk: True
- all_pass: True
- 审计账 custody-audit-ledger.json 8 事件(无口令/分片值)
- 独立读回 verify_readback.py 见下

诚实边界:纯本地模拟——5 个 custodian 目录在同一台机器同一目录下,不证明真分离保管;测试口令与测试包,分片留盘只为读回验收,真保管时分片须异地异人且本格不构成保管方案定版;Shamir 自实现未过密码学审计,真用须换成熟库并经掌舵人定版;未送 R2、真口令/轮换保留域未碰;flips=false、sellable=0、price=null、备份真数 0/4 未翻。入仓建议 `executor/backup/passphrase-custody-evidence.md`。
