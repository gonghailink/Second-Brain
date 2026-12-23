# 注册表 v4 正本切换（batch466/registry-v4-switch）

判定**过**。指挥官裁切换执行，2026-12-20。

- 正本：`source-registry-v4.json` 118,943B，sha256 `071e06fc…2564`，与 batch464 候选册逐字全等（cp 落盘，哈希对平）。
- 审计实读：**82 源 / 25 边 / 炼金 7**（registry2_audit.load() 改指 v4）。
- 消费者改指 3 件：batch425 who_expand、batch437 ecb_expand、batch448 who_sex_split，REGISTRY 改指 batch466 v4。
- 伴随测试改 2 处：test_registry2 计数 74→82、ILO 锚点 5866→440582（v4 状态更新）。
- 快照：`backup-pre-switch/` 5 件原文件，可回滚（恢复 5 件即退 v3）。
- v3 原件冻结未动：batch451 source-registry-v3.json sha256 `f395d722…4c13c`。

回归（本席实跑全绿）：test_registry2 8/8、test_registry_v4_prep 6/6、test_merge_fao 7/7、who_expand 7/7、ecb_expand 6/6、who_sex_split 7/7。

待补：目录卡入台账 5356d4c6 待 embedding 恢复；FFPI 现行入口未恢复；在制源（batch417/434/455/460/462/463 等）交付后入 v5。未部署未接生产总线。

## 2026-12-20 采集排期入册（掌舵人令）
- 采集方式/轮数/原因已记入采集源注册表正本并已并入注册表正本：顶层 `collection_schedule` + 82源逐源 `collection_schedule` 字段，默认4轮（北京时间10:00/17:00/22:00/02:00），限制有必要可调三轮（18:16:45亲令fallback）。
- 正本现 189,523B，sha256 `a90bc7a307363609fdadc8feaad835414cae61455fe5cffb5a396563010b452d`；快照与验收见 batch481/registry-v4-collection-schedule/README.md。
