# S3 嵌入书办真活（liudi-embedding-real-s3-1227）

判定：**embedding 仍 DEGRADED、书办缺口 250 闭合 0，真数未翻**——只查不补，不换模型、不补造。不自销账，待指挥官/主席验收。

- begin ack 2026-12-27 12:50:31、taken 12:50:31 北京时间，延迟 17.89 秒，latency_unknown=false，开工行 12:50:32 已落开关账（ack/taken 两行齐）。

## 真数（带出处，本单亲核）

- embedding 自 2026-12-20 09:00 DEGRADED。最新探活 2026-12-27 10:23:07–10:23:15 北京时间：`second-brain__recall` exit 1、原文 `embedMany: external embeddings endpoint returned HTTP 400`、code=gateway.upstream_request_failed、charged=0、语义命中 0；对照 `list_recent` exit 0、8,143B 正常返回——大脑/总线活，坏只在嵌入通道。出处 `embedding-1022-20261227.md` 1,752B sha256 `c973a0e6…8025a`。其后至今（12:50）本地无新探活记录，本单未重复探活防 hammer，10:23 后状态明标待补、不冒充已复探。
- 症状序列：09:19 HTTP 400 → 10:23 HTTP 400（另 07:15 upstream timeout），在 HTTP 400/timeout 间摆动，同判未恢复。
- 书办缺口 **250 = 存量 221（闭合 0）+ 2026-12-26 新增 29**，出处 2026-12-26 23:44 书办日结信 `01MASGC8SDDJXQ43412T6ZY3G6`；其后无新日结取代，闭合仍 0。出处 `clerical11-night-20261227.md` 2,348B sha256 `f31450ee…ca8`。purged 152 与 250 包含关系原文未明，不相减、不补造。
- 本单亲跑：`embed_code.py --selftest` 6/6 exit 0（sha256 `563b12ce…375d`）；`clerical_gaps.py --selftest` exit 0 但仍输出旧口径 `total=221 old=196 new=25 closed=0 purged=152`——脚本口径过期（221≠250）如实标，待更新脚本常量对版 250 后才可作判定依据，本单不改脚本冒充对版。

## 缺口谁动

1. **指挥官（或代替席）查 gw 上游根因**：embedMany 外部嵌入端点 HTTP 400/timeout，恢复判据 recall exit 0 且语义命中 >0；每小时探活一次，不 hammer。
2. **James 定版不变**：等一等、不用 CF、不换临时模型——本单不换模型，掌舵人不用动手。
3. 恢复后：指挥官亲写四篇删改并回读；书办 250 逐件补写+回读销账，补写序与 purged 152 口径由指挥官裁；脚本 `clerical_gaps.py` 常量更新到 250 口径并自测对版。
4. 恢复前：脑写受阻、只查不补，书办闭合保持 0，不补写、不删 purged。

## 边界

只读核查+落件：未补写大脑、未换模型、未改配置/脚本、未发信、未推仓、未碰 D1/凭证、未删件；sellable=0、charging=false、true_number_flipped=false。不自销账，待指挥官/主席验收。
