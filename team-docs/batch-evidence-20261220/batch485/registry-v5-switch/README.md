# 注册表 v5 正本切换（batch485/registry-v5-switch）
判定**过**。承 batch481 v5 备稿 + 掌舵人 2026-12-20 18:16:45 亲令「如果限制的有必要,可以调整为三轮」。
- 正本 `source-registry-v5.json` 204,739B sha256 `b9de25f7…c157b`，version=v5，82源/25边/炼金7，audit 实跑过。
- 三轮授权补入三处：`collection_policy.fallback_3round`（与 v4 collection_schedule 同文：默认4轮10/17/22/02，必要时并美东美西为02:00三轮10/17/02，触发条件/600档三轮每轮6.67标准等效·slim≤20实际分钟/阶梯4→3→2→停）、顶层 `collection_schedule` 兼容面、12快道源逐源 `collection.fallback_3round`。
- 消费者改指 v5（快照 backup-pre-switch/ 5件可回滚）：batch265 registry2_audit.load、batch425 who、batch437 ecb、batch448 who-sex、batch467 alchemy canonical 串；厂商面 stale 字样 v4→v5。
- 回归全绿：本件4/4、registry2 8/8、who 7/7、ecb 6/6、who-sex 7/7、alchemy 10/10、vendor 9/9、guanshi 10/10。
待补：目录卡入台账5356d4c6待embedding；FFPI入口；地域归轮/slim清单待六弟。未部署未点火。

- source-registry-v6.json: 453405B sha256 a750ec29d8f0f1955c93b6fb4f232114357da0c6ac71a55d3281d0acf987e1aa, version=v6, 89 sources/30 edges/7 alchemy (2026-12-24 in-repo).
