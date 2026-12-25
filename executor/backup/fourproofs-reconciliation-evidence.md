# 备份四证对账真样本 (2026-12-25,只本地,未推仓,主席亲推)

- 对账查 14/14 PASS(盘上包哈希7件+跨格一致性7件)
- 真数 **0/4 未翻**,flips=false,sellable=0,price=null,未部署

## 逐证对账
### 1-定时同步证 — NOT_PASS
- 过证标准:gw scheduled handler+secret登记+cron行+dry-run回执+真跑回执(R2远端)
- 本地证据:backup-four-proofs/SYNC-TRUE-RUN-20261225.md 同步动作链+冷存真包哈希对平;backup-lake-incremental 增量同步9查;backup-lake-tombstone 墓碑保留12查;backup-lake-offsite 双站点副本6查
- 缺口(保留域):handler/secret(凭证域主席亲手)/cron部署点头/R2真同步回执
### 2-解密复验证 — NOT_PASS
- 过证标准:真包独立解密:条目实数+抽样回读+明文哈希对平+明文即删回执
- 本地证据:backup-four-proofs/DECRYPT-TRUE-RUN-20261225.md 测试包解密链;backup-lake AES256加密/解密一致/错口令拒;backup-lake-encrypted-recovery 加密恢复全链;backup-passphrase-custody 3-of-5托管模拟
- 缺口(保留域):掌舵人批真口令使用,主席亲手/督导真包解密四件回执
### 3-keep2证 — NOT_PASS
- 过证标准:远端R2删旧3包+删后回读恰剩最新2包
- 本地证据:backup-four-proofs/KEEP2-TRUE-RUN-20261225.md 测试包逐包删+滚动+幂等;backup-lake-keep2 五代轮换盘上恰2包(本对账实数)
- 缺口(保留域):掌舵人批删哪3包(删除保留域)+远端复列+主席亲删+回读
### 4-版本自报证 — NOT_PASS
- 过证标准:workflow接manifest+部署后/export _meta回读+连续2日实跑清单
- 本地证据:backup-four-proofs/VERSION-TRUE-RUN-20261225.md 29包清单11查;version-manifest.json 本对账自洽复核;src/version.ts已入仓6ab9fc9e0(记录)
- 缺口(保留域):部署点头+_meta回读+主席gw凭证推workflow+2日回读

## 偏差登记
- offsite evidence.json copied_first_run=0/0 与 evidence.md 首轮2/2 不符:疑复跑覆盖首轮计数;哈希链不受影响,计数口径待该格修
- incremental 副本 manifest sha 与原湖不同:该格模拟改动件(700B vs 699B),属设计内模拟,非漂移

## 诚实边界
本地同步/解密/keep2/版本动作链均已真跑通且哈希链跨格对平,但四证过证标准均含保留域一步(R2真同步/真口令/远端删包/部署),无一证可翻。入仓建议 `executor/backup/fourproofs-reconciliation-evidence.md`。
