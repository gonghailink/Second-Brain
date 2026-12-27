# S1 embedding探针（liudi-embedding-probe-s1-1227）

判定：**embedding 仍 DEGRADED，未恢复**——recall exit 1、HTTP 400、语义命中 0；对照 list_recent exit 0，大脑/总线活、坏只在嵌入通道。不自销账，待指挥官验收。

- begin ack 2026-12-27 08:32:13、taken 08:32:15 北京时间，真延迟 25.98 秒，latency_unknown=false，开工行 08:32:16。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`914ffaf2`，工作树脏 0，与派单仓头一致。triad all PASS。REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 整点镜像后验根治）。

## 探针实数（总线客户端只读亲跑）

- `second-brain__recall`（query="four systems membership bus cockpit"，limit=3）：2026-12-27 08:33:11–08:33:20 北京时间，耗时约 9.1 秒，**exit 1**，回包 200B，原文 `embedMany: external embeddings endpoint returned HTTP 400`，code=gateway.upstream_request_failed，charged=0，**语义命中 0**。
- 对照 `second-brain__list_recent`（limit=3）：08:33:27–08:33:29，耗时约 2.1 秒，**exit 0**，回包 8,143B，正常返回条目。
- 症状序列：07:15 upstream timeout（约 32 秒）→ 本次 HTTP 400（约 9.1 秒）；两种症状同判未恢复，不冒充好转。embedding 自 2026-12-20 09:00 DEGRADED 至今。
- 恢复判据不变：recall exit 0 且语义命中 >0 才算恢复。James 定版等一等、不用 CF、不换临时模型。

## 书办 250 状态

- 最新口径 **250 = 存量 221（闭合 0）+ 2026-12-26 新增 29**，出处 2026-12-26 23:44 书办日结信 `01MASGC8SDDJXQ43412T6ZY3G6`；今晨仓内信件 CMD433/434/435 + LIUDI076–079，无新书办日结，250 无新数取代，**闭合仍 0**，只查不补。
- 恢复后指挥官亲写四篇删改回读、书办 250 逐件补写销账。

## 边界

只读探针+落件：未补写大脑、未换模型、未改配置、未发信、未推仓、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。08:50 敲指挥官时报本探针实数+书办 250，请查 gw 上游根因；掌舵人不用动手。不自销账，待指挥官验收。

## 2026-12-27 13:27 更新（liudi-embedding-probe-s3-1227）

判定：**embedding 仍 DEGRADED（据最新探活记录），真数未翻**。不自销账，待主席验收。

- begin ack 2026-12-27 13:27:30、taken 13:27:31 北京时间，延迟 19.35 秒，latency_unknown=false，开工行 13:27:32 落开关账两行齐；交付行未投不冒充。
- 最新探活记录仍为 2026-12-27 10:23 北京时间：recall exit 1、embedMany 外部端点 HTTP 400、语义命中 0、charged=0；对照 list_recent exit 0 正常，大脑/总线活、坏只在嵌入通道（出处 embedding-real-20261227.md 2,705B）。
- 本单未新探：本席 gw 连接器工具列表无 recall 工具（亲查命中 0），不锤接口、不冒充已复探；10:23 后状态明标待补。恢复判据 recall exit 0 且语义命中 >0。
- embed_code.py --selftest 本单亲跑 6/6 exit 0。embedding 自 2026-12-20 09:00 DEGRADED，书办 250 闭合 0。
- 谁动：指挥官/代替席查 gw 上游根因并每小时探活一次；James 定版等一等、不用 CF、不换临时模型；恢复后亲写四篇回读、书办逐件销账。掌舵人不用动手。
- 边界：只读核查+落件，未探接口、未换模型、未改配置、未推仓发信、未碰 D1/凭证、未删件；sellable=0、charging=false、true_number_flipped=false。
