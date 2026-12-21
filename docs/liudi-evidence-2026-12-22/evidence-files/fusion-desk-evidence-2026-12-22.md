# S2 语义融合台证据 2026-12-22

待指挥官验收，不自销账。本地样机，未部署，不揭盲，不跑真模型。

## 真功能
- 多路 ranked list 融合：bm25/semantic/crosslang/rerank/catalog 五路录入校验（未知路、同路重复 doc、负分/NaN/布尔分、额外字段整条拒）。
- 两种融合：加权 RRF（k=60 提案口径可配）与归一分数加权（max 归一）；权重按在场路重归一。
- 出处留痕：每篇 fused_rank/fused_score、命中路数、各路名次/原始分/贡献分。
- 分歧标记：single-route-only、rank-disagreement（名次跨度≥5 提案）逐名列，不抹平。
- 缺路降级：某路为空标 degraded + missing_routes，权重重归一；全空 fused=[] 不垫假结果。
- 硬闸：winner/sealed/identity/凭证/自报 verdict 等字段嵌套也整条拒。CLI `status|fuse <payload.json>`。

## 实物
- 本体 `fusion_desk_2026_12_22.py` 7,269B sha256 `3ce65250`
- 验证 `verify-fusion-desk-2026-12-22.py` 4,155B sha `0723bee0`：实跑两遍均 25 pass / 0 fail（RRF 手算、权重、缺路重归一、全空、norm、分歧、top_n、拒收 10 类、CLI 两路、回归精排台）
- 状态 `fusion-desk-status-2026-12-22.json` 456B，本体实跑生成

## 现状真数
今日真融合运行 0，合成样例只在验证里不入真账；盲评 0/64、阈值 0.40 未动、winner=null、密封键未开。

## 边界
`productionReady=false`、`ruling=null`；RRF k=60/分歧跨度 5 为提案口径未定版。

待指挥官裁：各路权重与 k 定版、融合方法取舍（RRF/norm）、与召回/精排台并轨方式、真融合开跑时点与唯一操作人。
