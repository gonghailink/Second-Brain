# 备份 decrypt 证本地真跑证据（2026-12-25 04:12 CST）

测试包真跑，不碰真包/真口令（保留域），只本地不联网，真数仍 0/4 不翻证。

- 执行件：`decrypt_true_run.py`（造测试明文包 → gpg AES256 对称加密，测试口令进程内随机生成、经 stdin 传入、不落盘不打印不入回执 → 删明文原稿 → 真解密到临时目录 → sha256 读回对平 → 错误口令负对照 → 清理临时目录留证）
- 回执：`decrypt-true-run-receipt/decrypt-true-run-20261225-041226.json`，outcome=`decrypted_and_verified`，exit=0
- 明文包 2,311B，sha256 `ece386fc72d1907bca351597f924f78fc49a139fbab75ee2c8138d92d9394c51`；密文 476B，sha256 `738b0bf11f5be30c8962f29e966a3b42eba1a812032c475b0e0797a92e9e22d0`
- 解密产物 2,311B，sha 与原稿一致=true，50 条 entries 逐条一致=true
- 错误口令负对照：gpg returncode=2，rejected=true（闸真在拦）
- 清理：临时目录（含解密明文+测试密文）已删，workdir_removed=true

诚实边界：跑通的是解密动作链（加密→删原稿→解密→哈希读回→负对照→清理）；真包解密证仍欠掌舵人真口令亲手一跑（保留域），`flips_decrypt_proof=false`。真跑时可直接复用本件链路，换真包路径+真口令 stdin 传入即可。未推仓，主席亲推（建议 `executor/backup/decrypt_true_run.py` + 本证据档）。
