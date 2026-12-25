# 备份加密恢复演练真跑 (2026-12-25)

补上一格恢复演练的真缺口:那格只验加密包哈希、未解密(测试口令未记录)。本格全链真跑解密恢复。

- 源:阿拉丁本地湖真文件 3 件,10117B(scratch 主湖副本,真湖未触碰)
- 打包:确定性 tar(mtime=0,含逐文件 sha256 manifest)20480B,sha256 `26d13421e8d0358af9b892c7935d98ca5f471719241537b7868ef7cbac05ebd1`
- 加密:gpg AES256 对称(S2K mode3),测试口令进程内随机生成、经 stdin 传 gpg、永不写盘/不打印/不入证据;包 `cold-store/lake-backup-encrypted-26d13421e8d0.tar.gpg` 2632B,sha256 `364adb1d08720dd5c1af13aa52530bf48838ee66d3c26adf87258bd29b1ba68d`;密文不含明文标记 True
- 灾难模拟:主湖整目录删除 + 明文 tar 销毁,只剩冷仓加密包
- 错口令:解密被拒 True,且不留明文残片 True
- 篡改:密文翻一字节,解密失败/哈希不对检出 True
- 正口令恢复:解密 tar sha 与原件逐字节一致 True;解包 3 文件逐哈希与 manifest/源全对版 True;RTO 577.05ms(本地 3 文件小样本口径,含 S2K 密钥派生)
- 口令未落盘:扫本目录全部文件无口令 True
- 独立读回 verify_readback.py 9/9 ALL PASS(证据/加密包/恢复树三方哈希对版,无明文 tar 残留)
- 可复跑:encrypted_recovery_drill.py(每跑新生成测试口令与新密文,旧包同名覆盖)

诚实边界:只本地冷仓,未送 R2/真异地;测试口令用后即弃,本格证明的是加密-解密-恢复管线通,不证明未来凭真口令可恢复——真口令保管/轮换属掌舵人保留域,未碰;RTO 为小样本非生产口径;flips=false、sellable=0、price=null、备份真数 0/4 未翻。入仓建议 `executor/backup/lake-encrypted-recovery-evidence.md`。
