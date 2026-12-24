# 实时事件通道真跑一格证据(2026-12-25)

本地 WebSocket 统一事件层真发真收,只绑 127.0.0.1,未部署、未接 gw 总线、未推仓,主席亲推。

## 实物
- `ws_event_channel.js`(6,414B):Node 标准库手写 RFC6455 服务端(帧编解码/掩码/ping-pong/close),事件形状 {seq,id,type,at,payload},类型白名单 6 类,凭证字段递归拒绝只报字段名,id 幂等,事件落本地 JSON 账本(tmp+rename+fsync),订阅按 lastSeq 重放。
- `run_evidence.js`(5,355B):真 WebSocket 客户端(Node 全局 WebSocket)11 步真跑。
- `verify_channel.js`(875B):独立进程读回对账 6 项。
- `event-ledger.json`(700B,sha256 `368739397ecc…f133`):3 条事件 seq 1-3。
- `evidence-realtime-20261225.json`:每步前后态。

## 真跑结果(ALL PASS,exit 0)
1. 服务真监听 127.0.0.1 随机端口;订阅空重放 replayCount=0。
2. 发布 membership.activated → ack seq=1;订阅者实时收到(replay=false)。
3. 同 id 重发 → duplicate=true 幂等,账本不增。
4. 非白名单类型 chat.message 拒;凭证字段 apiKey 拒只报字段名;两次拒绝账本 sha 前后一致。
5. 订阅者断线期间发 settlement.sold/market.listing_approved(seq 2,3);重连 lastSeq=1 真重放 2 条(replay=true,顺序对)。
6. 独立进程读回 6/6 PASS:事件3/seq连续/id唯一/类型白名单/无凭证字段/nextSeq=4。

## 诚实边界
本地真通道一格,不是生产实时:未接 gw 总线统一事件层、未接驾驶舱/会员执行器事件源、无鉴权/多租户/背压/跨实例广播,生产仍 2 分钟轮询,不冒充真实时已上线。下一步真链:执行器事件→此通道 publish、驾驶舱订阅、gw 总线接入,需主席定落点。price=null、sellable=0、真数未翻。
