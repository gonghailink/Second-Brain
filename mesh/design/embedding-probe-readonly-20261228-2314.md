# embedding 探活只读核（2026-12-28 23:14 CST，S2 夜线补位）

- 判定：**仍 DEGRADED，未恢复**。与 22:06 探针（`mesh/design/embedding-recovery-probe-20261228.md`，commit `08f958d8`）症状逐字一致，无恢复迹象。不自销账，待主席验收。
- 守定案：不换模型、不用 CF、不改配置、不写大脑（James 定版等恢复）。

## 亲跑探活（只读，2026-12-28 23:13–23:14 CST）

1. 语义探活：`client_bus.py call-tool second-brain__recall`（query=「embedding DEGRADED 英伟达嵌入通道恢复探活」，topK=3），23:13:59 CST 起、约 3.3 秒，exit 1，回包 200B，原文：`embedMany: external embeddings endpoint returned HTTP 400`，`code=gateway.upstream_request_failed`，charged=0，语义命中 0。
2. 对照面：`second-brain__list_recent` exit 0、回包 8,143B（与 22:06 同字节），charged=0——大脑本体与非嵌入读面正常，故障只在外部嵌入通道一面。

## 口径与受挡面（承 22:06 件，不垫数）

- embedding（nemotron-3.5-embed-8b）自 2026-12-20 09:00 CST 起 DEGRADED，今晚 22:06 与 23:14 两探均为 HTTP 400、charged=0。
- 恢复判据不变：recall exit 0 且返回语义命中 >0。本轮两项均未达。
- 受挡面不变：语义搜索、脑写、书办 268 逐件销账、语义新封判定，均等恢复；本地骨架/目录卡不依赖向量照常推进。
- 根因在外部嵌入端点请求面，须指挥官侧查 gw 上游配置与状态；本席不碰凭证、不擅自换通道。

## 边界

只读探活：未写大脑、未改配置、未换模型、未用 CF、未碰 D1、未删件；sellable=0、charging=false、三锁 0/19、真数 0/118、书办 268 不变。
