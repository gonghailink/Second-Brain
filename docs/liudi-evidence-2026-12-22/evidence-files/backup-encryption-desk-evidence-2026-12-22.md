# S5 备份加密台证据 2026-12-22（待指挥官验收，不自销账）

与验证台（验证运行）、介质台（实有腿健康）、副本台（副本账）分工：本台逐包登记加密姿态——算法/模式/KDF/钥匙托管引用/恢复码有无/密文哈希，强弱纯由登记字段推导，永不信自报，永不收钥匙/口令值。不碰真包、不碰凭证、不购买、不部署。

## 实物（comms-methods/）
- 核心 backup-encryption-desk-core.mjs 6,562B sha256 `beb3f612`
- CLI backup-encryption-desk.mjs 1,653B sha `aae16b88`（无参出台账写 JSON/MD；--check 只校验一条并出推导姿态，自报 secure 实测拒收 exit1）
- 台账 backup-encryption-desk-2026-12-22.json 1,184B sha `ead0afab`（核心实跑生成）+ .md 784B sha `5de655a0`
- 验证 verify-backup-encryption-desk.mjs sha `1b369b10`：实跑两遍均 25 pass / 0 fail，记账后回读复跑见开关账

## 真功能
- 登记校验：算法白名单（强 aes-gcm/xchacha20-poly1305/aes-256-xts，弱 des/3des/rc4/ecb/zipcrypto/none 逐名标弱）、KDF 白名单（argon2id 须内存、pbkdf2 须迭代数）、钥匙托管引用必填、恢复码布尔必填、密文哈希 64 位 hex、钥匙创建时间不超前；钥匙值/口令/凭证类字段（嵌套也拒）、自报 secure/encryptedOk/posture、金额整条拒收。
- 姿态推导不信自报：strong / strong-with-gaps / weak / unencrypted，缺口逐名列——弱算法、ECB 模式、无 KDF、PBKDF2 迭代<600000（提案）、Argon2id 内存<64MiB（提案）、密文哈希未知、无恢复码、钥匙与包同持有人（分离提案）、钥匙年龄>365 天轮换提醒（提案）。
- 登记闸：同 packId 同字段幂等、异字段冲突停闸报指挥官，不覆盖。

## 现状真数
- 已知包 2：pack-2026-12-19（GitHub 腿 526,741B）、pack-2026-12-17（网盘腿 518,508B）
- 加密登记 **0**，两包姿态均 `unknown-unregistered`（算法/钥匙持有人/密文哈希全未知，不垫数冒充已加密），强姿态 0/2，判定 `encryption-gaps-open`
- 指纹仍缺 14 字段，合成样例只在验证里、不入真账

## 边界照实
加密齐≠可恢复；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，purchaseAllowed=false，amount=null。

待指挥官裁：强弱算法表与 KDF 阈值（PBKDF2 600000/Argon2id 64MiB/轮换 365 天）定版、两包加密姿态真登记排程与唯一操作人（钥匙持有人点名只登记引用）、钥匙与包分离口径；介质三决策与购买归 James（钱只列不买）。
