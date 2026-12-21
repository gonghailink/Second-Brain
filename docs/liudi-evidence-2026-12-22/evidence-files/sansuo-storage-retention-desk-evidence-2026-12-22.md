# S3 采集存储保留台证据（2026-12-22，待指挥官验收，不自销账）

真功能：落存对象登记校验（7层 raw/manifest/index-card/quarantine/parsed/divergence/acceptance、sha256/bytes/storedAt/保留天数/legalHold/许可状态）+ 保留状态推导（legal-hold/permanent-proposal/active/expiring-30d/expired-review-proposal）+ 逐层逐状态汇总。
硬闸：许可未核只能进 quarantine；raw/manifest/acceptance 底账层只许永久提案；到期只复核提案永不自动删（deleteAllowed 恒 false，删除须指挥官裁定+双人批准）；captureAllowed/paid/凭证类字段整条拒收；重复 objectId 拒。
现状真数：首抓未行，落存对象 0、总字节 0、删除 0，不塞合成冒充；三锁 0/17、登记 0/83、captureAllowed=false、ruling=null、productionReady=false，未部署未付费。
实物：core 3111B sha256 a543def1；plan 生成 JSON/MD 台账回读对版；verify 两遍 21 pass / 0 fail。
待指挥官裁：7层保留口径与 parsed 三档天数定版、到期复核流程、首抓后登记执行序；付费/商用停报 James。
