# 数据代理售卖样机切片证据（2026-12-20）

掌舵人 18:49 令：六弟与指挥官商量好代理售卖数据接口，运用到最新开发图纸上去开发。

- 图纸落位：大计划第六层「对外数据服务」主节点下数据代理器官；指针第五层管理开关面、第十层资金收入线、第十二层生态厂商面。不新开层。
- core：`data-proxy-distributor-core.mjs` 8,702B sha256 `adad5b64…38a0`
- verify：`data-proxy-distributor-verify.mjs` 实跑 **30 pass / 0 fail**（输出 `data-proxy-distributor-verify-output.txt`）
- 覆盖：代理商资格审核（厂商/开发者＋用户群体数据三档证据任一过初审、只验聚合拒个人原始、小配额池试分发）、两档开关状态机（off/pending_review/on_selfuse/on_distributor/grace/freeze/revoked，关背书只停分发、关开关级联吊销子Key、revoked终态）、分发三档（衍生默认/归一化/原始仅许可明许）、许可闸逐源判定（82源合格25、conditional未落地不可分发、no永不、unknown fail-closed、多源最严）、配额池子Key划拨（总和不超池/scope子集/独立限速/池增长须真实下游聚合）、哈希链审计形状、引流牌/分发牌分开、默认一级分发。
- 边界：本地样机，未部署、未接总线/真身份/真Key、未支付、`price=null` 不定价、`productionReady()=false`；合格25名单为集合判定形状，真实名单待82源许可审计登记表接入；审计摘要为样机形状，真哈希算法生产接线待裁；金额/分成/施工时点保留域报掌舵人。
- 待指挥官验收，不自销账。
