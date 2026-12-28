# embedding 恢复探针只读核（2026-12-28 22:06 CST）

- 判定：**仍 DEGRADED，未恢复**。大脑本体与总线活，故障只在外部嵌入通道一面。不自销账，待主席验收。
- 守定案：不换模型、不用 CF、不改配置、不写大脑（James 2026-12-20 定版等恢复）。

## 亲跑探活（只读，2026-12-28 22:05–22:06 CST）

1. 语义探活：`client_bus.py call-tool second-brain__recall`（query=「embedding DEGRADED 英伟达嵌入通道恢复探活」，topK=3），exit 1，约 7 秒，原文：`embedMany: external embeddings endpoint returned HTTP 400`，`code=gateway.upstream_request_failed`，charged=0，语义命中 0。
2. 对照面：`second-brain__list_recent` exit 0、回包 8,143B，非嵌入读面正常——大脑没死、数据可读。
3. 总线面：mesh `list-tools` exit 0；octafuse probe root_info/auth_models 均 HTTP 200（version 2.21.0）。主 MCP 端点会员票 401 属设计内（连接器文档明记），不计故障。

## 背景口径（带出处）

- embedding（nemotron-3.5-embed-8b）自 2026-12-20 09:00 CST 起 DEGRADED，至 2026-12-27 08:33 多次亲探仍 HTTP 400 / upstream timeout 两症摆动、charged=0（memory/2026-12-27.md 多条）；今晚症状为 HTTP 400，未见恢复迹象。
- 恢复判据不变：recall exit 0 且返回语义命中 >0。
- 受挡面：语义搜索、脑写、书办 268 逐件销账、语义新封判定，均等恢复；本地骨架/目录卡不依赖向量照常推进。

## 下一步

- 继续探活（指挥官席每小时口径）；恢复即亲写回读、书办逐件销账。
- HTTP 400 持续多日，根因在外部嵌入端点请求面（模型名/维度/配额类），须指挥官侧查 gw 上游配置与状态；本席不碰凭证、不擅自换通道。

## 边界

只读探活：未写大脑、未改配置、未换模型、未用 CF、未碰 D1、未删件；sellable=0、charging=false、三锁 0/19、真数 0/118 不变。
