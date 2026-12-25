# 备份四证保留域清单真样本 (2026-12-25,只本地,未推仓,主席亲推)

- 真数 **0/4 未翻**,flips=false,sellable=0,price=null,未部署
- 清单只枚举保留域闸门,不构成批准;未碰口令/未删包/未连R2

## 1-定时同步证 — NOT_PASS
- 过证标准:gw scheduled handler+secret登记+cron行+dry-run回执+真跑回执(R2远端)
- 本地证据:backup-four-proofs/SYNC-TRUE-RUN-20261225.md exists=True 1896B sha256=22f309afe4c3e8a2…
- 本地证据:backup-lake-incremental-20261225/evidence.md exists=True 1055B sha256=202ff8d343358fc9…
- 本地证据:backup-lake-tombstone-20261225/evidence.md exists=True 1243B sha256=80fd50c6cc650e82…
- 本地证据:backup-lake-offsite-20261225/evidence.md exists=True 783B sha256=5c5260c0334169eb…
- 闸1a [部署] gw backup-sync handler部署 | 批:掌舵人点头 | 执行:主席亲手/督导 | 回执:handler版本号+部署回读 | 回滚:停用handler回滚上一版
- 闸1b [凭证] secret登记(R2凭证入gw) | 批:掌舵人批 | 执行:主席亲手,值不入聊/文件/日志 | 回执:登记回读(只记名称/时间,不记值) | 回滚:吊销secret
- 闸1c [部署] cron行启用(每日05:30 CST) | 批:掌舵人点头 | 执行:主席 | 回执:cron行回读+dry-run回执 | 回滚:停用cron行
- 闸1d [外部承诺/远端写] R2真同步真跑 | 批:掌舵人点头 | 执行:主席督导 | 回执:远端包名+字节+sha256回读对平本地 | 回滚:远端包保留keep2规则处理,不硬删

## 2-解密复验证 — NOT_PASS
- 过证标准:真包独立解密:条目实数+抽样回读+明文哈希对平+明文即删回执
- 本地证据:backup-four-proofs/DECRYPT-TRUE-RUN-20261225.md exists=True 1423B sha256=26ff98c2a2389ca5…
- 本地证据:backup-lake-encrypted-recovery-20261225/evidence.md exists=True 1750B sha256=798977dfd73b3de6…
- 本地证据:backup-passphrase-custody-20261225/evidence.md exists=True 1683B sha256=922f319b38c99fe0…
- 闸2a [凭证] 真口令使用批准 | 批:掌舵人批 | 执行:主席亲手/督导,不露值 | 回执:批准记录(不含口令值) | 回滚:不适用,单次使用
- 闸2b [凭证/数据] 真包解密+明文即删 | 批:随2a | 执行:主席亲手 | 回执:条目实数+抽样回读+明文哈希+删除回执四件 | 回滚:明文即删,无副本留存

## 3-keep2证 — NOT_PASS
- 过证标准:远端R2删旧3包+删后回读恰剩最新2包
- 本地证据:backup-four-proofs/KEEP2-TRUE-RUN-20261225.md exists=True 2852B sha256=4dec5fabb4116389…
- 本地证据:backup-lake-keep2-20261225/evidence.md exists=True 2282B sha256=a85bb1219a7e0610…
- 本地证据:backup-lake-offsite-counting-20261225/evidence.md exists=True 1169B sha256=184a345ef6ebd8a7…
- 闸3a [不可逆删除] 批删远端旧3包(点名包名) | 批:掌舵人批删哪3包 | 执行:主席亲删 | 回执:删前远端复列(5包名+sha) | 回滚:不可逆,删前须确认最新2包完好可解密路径
- 闸3b [删除验收] 删后回读 | 批:随3a | 执行:主席 | 回执:远端恰剩最新2包清单+sha对版 | 回滚:无

## 4-版本自报证 — NOT_PASS
- 过证标准:workflow接manifest+部署后/export _meta回读+连续2日实跑清单
- 本地证据:backup-four-proofs/VERSION-TRUE-RUN-20261225.md exists=True 1658B sha256=51c3f2cc1f59c0a8…
- 闸4a [凭证] workflow接manifest推送(gw出远门凭证) | 批:掌舵人知晓 | 执行:主席亲推,一次性换好 | 回执:提交sha+workflow回读 | 回滚:revert提交;接线早于部署会打红每日备份,须同窗口
- 闸4b [部署] 母舰部署 | 批:掌舵人点头 | 执行:主席督导 | 回执:部署版本号+/export _meta回读 | 回滚:回滚上一部署版
- 闸4c [验收] 连续2日实跑清单对平 | 批:随4b | 执行:主席 | 回执:2日清单+manifest哈希对平 | 回滚:无

## 执行顺序(依赖写死)
1. 3 keep2(最短:批删→删→回读→1/4)
2. 2 解密复验(批口令→真包解密四件→2/4)
3. 4 版本自报(部署点头→_meta回读→workflow接线→2日→3/4)
4. 1 定时同步(handler/secret/cron→dry-run→真跑→4/4)

## 诚实边界
清单为保留域闸门枚举样本:本地动作链已真跑通(证据哈希见各证),四证过证均卡保留域一步,未批未执行,真数0/4未翻;清单本身不构成批准,不碰口令/不删包/不连R2/未部署
入仓建议 `executor/backup/fourproofs-reserved-checklist-evidence.md`。
