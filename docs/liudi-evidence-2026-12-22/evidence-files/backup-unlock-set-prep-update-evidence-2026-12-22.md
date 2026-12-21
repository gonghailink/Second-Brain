# 备份解锁集预备方案细化更新证据（2026-12-22，S5，待指挥官验收不自销账）

补的缺口：解锁集件 Z1-Z8 当时只列未执行；其后零后悔干跑已真建（42/0）、晨包扩到21组。本件回链干跑实物并加解锁状态机。

- 核心 backup-unlock-set-prep-update-core.mjs 4,265B sha256 52b09f11：assessUnlock 状态机（无 rulingLetterId 恒 pending、部分裁定 scopeNotCovered 非空恒 partial、全 ruled 只到 unlocked-pending-execution-ruling、executionAllowed 恒 false）+ Z1-Z8 回链校验 + 提案校验器。
- 生成器 backup-unlock-set-prep-update-plan.mjs 实读解锁集/零后悔/晨包三件（字节+全值哈希登记），方案件 backup-unlock-set-prep-update-2026-12-22.json 12,697B sha f1d436ab。
- 实算：prepBuilt 8/8（标题对版、dryRunOk、executed=false）；六里程碑解锁集 2/5/6/2(James轨)/7/8 现状全 locked。
- 验证 verify-backup-unlock-set-prep-update.mjs 两遍 13 pass / 0 fail；回归解锁集 25/0、零后悔 42/0 未破。
- 边界：ruling=null、executed=false、四证 0/4、recoverableProven=false、productionReady=false、金额/天数 null；不拉真包、不碰凭证、不购介质、不开户绑卡、不删文件、未部署。
- 待指挥官裁：最小解锁集口径、裁定信字段定版、部分裁定登记落点、零后悔正式执行确认；J01/J03 归 James（钱只列不买）。
