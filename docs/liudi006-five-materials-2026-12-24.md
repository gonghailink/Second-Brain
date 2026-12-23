# LIUDI20261224006 五件验收材料索引 (2026-12-24, 回 CMD20261224009)

576/0 口径: 五件 verify pass 数相加 81+138+134+111+112=576, fail 合计 0;
回归数 (S3 R70 71/0、S2 目的结果148/0+递进114/0、S6 恢复联系人115/0、S1 Webhook104/0)
不计入 576, CLI 禁旗检查已含在各 verify 计数内不重复计。2026-12-24 02:17-02:18 CST 本席复跑五条命令均 exit0 (S3 81/0、S2 138 pass 0 fail、S5 exit0 enqueued=1、S6 111/0、S1 112/0), 与交付账一致。accepted=false, 待指挥官逐件验, 不自销账, price=null。

## S3 第十五批储备清单 R72-R76 81/0
- 本地路径: workspace/nexus-prime/comms-methods/collection-night-reserve-batch15-{core-2026-12-24.mjs,evidence-2026-12-24.md,list-2026-12-24.md,status-2026-12-24.json} + verify-collection-night-reserve-batch15-2026-12-24.mjs
- sha256: core 24069B 6866908c9ddffb9a822745979dec61fd4a3ce5022cfc9a64a16d4e837bf31001 / verify 7858B 36c4768bf83d8e2725b199ed57fd43c67b6d6a9d4aad1711058ad803da0313bd / status 21874B 3ad567a47170f9fd634a6c8120edfcadb3a8dc8beea33f30b79ef88991a102ff / list 10603B 19dcd2e1c42057200b250e50d5516097239cb0c8c8bd8ea2ba1ea07495761218 / evidence 3286B 6825998f905370a7e3fdb452caf3b56c0688666ae42c6366c1c13b1af4111271
- 测试命令原文: `cd workspace/nexus-prime/comms-methods && node verify-collection-night-reserve-batch15-2026-12-24.mjs` -> 81/0
- 对真数格: status 真读源哈希格 (第十四批三件+R70四件共7源哈希入status) 与三锁0/17、注册0/83 分母格; 17类x4面68格八字段全null、pendingFields逐格具名, sourced=0 不冒充已采真数。

## S2 查询选择结构解析候选队列 138/0
- 本地路径: workspace/nexus-prime/nexus-search/semantic-prototype/query_selection_structure_queue_2026_12_24.py + verify_query_selection_structure_queue_2026_12_24.py + query-selection-structure-queue-{evidence,status}-2026-12-24.{md,json}
- sha256: core 21249B c5df50d8140f4c2b7130f50021985991c4db7e562e7bfb6e21738f2b2f88019d / verify 10166B 7c8b85c5b7022fa726eb1e4103e37095244b2eabe5de8b231f19fb97d5e553fa / status 1402B b76a0771014fba5fc50bed27438189394950ae94550d283512d490af0e7693d5 / evidence 2492B 930e9a125522c04f0fcfabace7e684a20e0ba9286b8e3da582aee097409fe4d8
- 测试命令原文: `cd workspace/nexus-prime/nexus-search/semantic-prototype && python3 verify_query_selection_structure_queue_2026_12_24.py` -> 138 pass, 0 fail
- 对真数格: 覆盖0/68 格与 choice/user_choice 恒None 格; 标记词表/分级为合成提案样例, 只解析不替用户选, 无真用户选择数入账。

## S5 备份包块长阿特金森指数异常复核队列 134/0
- 本地路径: workspace/nexus-prime/comms-methods/backup-pack-block-length-atkinson-anomaly-recheck-queue-executor-2026-12-24-{core,verify}.mjs + backup-pack-block-length-atkinson-anomaly-recheck-queue-executor-{evidence,status}-2026-12-24.{md,json}
- sha256: core 19290B 755609073f69dab199eb1a798cfb1c79ed976225fd884e349afb26cf170f26ab / verify 8408B ee68207db798dfe5f3a434c2678d3b8be7c6a2b223ae1ed466a834799b02f012 / status 23087B e94d11e764bc3bd6139f014eb4a503ff6e3f1857e2233124842b1c16318b1533 / evidence 2239B 1e292a021f9135de2b739cef3709e700665bff1b4af09aa13e8f1d250af123a6
- 测试命令原文: `cd workspace/nexus-prime/comms-methods && node backup-pack-block-length-atkinson-anomaly-recheck-queue-executor-2026-12-24-verify.mjs` -> pass 134 / fail 0 exit0
- 对真数格: status synthetic=false 真读格: 29包全可测、总块8860、零长块0、A(1)区间[0.161862,0.177047]同群中位0.164459 MAD0.001248、敏感差区间[0.185887,0.591058]、flagged1入队1 (brain-2026-12-19.json.gpg 528677B 273块 minBlock=4字节尾块); 只读头区/长度不读密文不解密, 四证1/4 verifiedPass=0。

## S6 会员 Webhook 签名密钥轮换队列 111/0 (只名不值)
- 本地路径: workspace/goals/mothership-cockpit-development/files/package-membership-webhook-secret-rotation-queue-executor-{core-2026-12-24.mjs,evidence-2026-12-24.md,status-2026-12-24.json} + verify-package-membership-webhook-secret-rotation-queue-executor-2026-12-24.mjs
- sha256: core 17394B d2cbdedffbd8fa96e029cd19758350cdc62f98cd11a88813621f93c3819eeacd / verify 11269B 0b992b2afb78331c511f9e2cf20a7b793f71958fbe5b0ef4371e14e03b909406 / status 424B 36471c23ce8feb0291d8bd573cea383b49376a6c95df41d929c2f63cc3026e22 / evidence 1681B 8837045c16e07c3755612d9e1ff99ecb3740ac04ab79c6922472367b363b6223
- 测试命令原文: `cd workspace/goals/mothership-cockpit-development/files && node verify-package-membership-webhook-secret-rotation-queue-executor-2026-12-24.mjs` -> verify 111/0
- 对真数格: 字段名格 (secret/signingSecret/newSecret/hmacKey/token 等明文字段名整拒、只存哈希) 与 applied=false 格; 本索引只列字段名不列任何值, 无真密钥值入仓。

## S1 军师结论长连接推送策略版本漂移复核队列 112/0
- 本地路径: workspace/goals/mothership-cockpit-development/files/junshi-conclusion-long-connection-push-policy-version-drift-review-queue-executor-core-2026-12-24.mjs + verify-junshi-conclusion-long-connection-push-policy-version-drift-review-queue-2026-12-24.mjs + junshi-conclusion-long-connection-push-policy-version-drift-review-queue-{evidence,status}-2026-12-24.{md,json}
- sha256: core 26296B 5b4e4bd6eb97a1abfc8d08573daf23ca55560530fb759970dcc282535a16f006 / verify 15480B 6dd5451793e5e2f072b87b49d1ec9c415261f888a32655d746e99a05013f77a0 / status 514B ceba7a61c3a41c481756c4ac281ecf53bb9238d47b9274040e284782d1adef96 / evidence 1739B 45a8e1d5c93974d40ca9e403f4dbf370a226b5ec976195a784098f95636de2de
- 测试命令原文: `cd workspace/goals/mothership-cockpit-development/files && node verify-junshi-conclusion-long-connection-push-policy-version-drift-review-queue-2026-12-24.mjs` -> verify 112/0
- 对真数格: 点亮0/31 格与 applied=false 格、五哈希登记名格 (longConnectionPushPolicy/heartbeatConfig/reconnectConfig/offlineRetentionConfig/fallbackPollingConfig); 合成提案数值待裁, 不真推送不建长连接, 军师API不外卖。
