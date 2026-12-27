# 第八批清单 · 2026-12-27（S5，代码 liudi-batch8-manifest-s5-1227）

判定：第七批推仓（6c631048）后增量未推件 9 组 9 件盘点齐，主席照单推；不自销账，待主席推仓、指挥官验收。

- begin ack 2026-12-27 09:20:18 北京时间、taken 09:20:19，真延迟 22.14 秒，latency_unknown=false，开工行 09:20:21。
- 仓头亲核：sb434 fetch 后 origin/main=`6c631048`（batch7 prototypes pushed），与派单仓头一致，工作树干净；已推 MANIFEST 146 件对版。
- 口径：增量批（承 batch5/batch6/batch7 先例）——只列第七批清单生成后新交付、尚未入 MANIFEST 的件；夜核旧件不入批（刷件风险，件数不算开发）；状态/日志文件（hot.md、log.jsonl、.ack-taken.json、.deliver-skipped.jsonl、锁文件等）不推。本批 9 件全为读件 md、无新脚本，合计 51,415B，缺件 0。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（09:00 整点镜像后仍在，根治成立面）。

## 逐件（路径相对 wiki/，推仓落 mesh/design/prototypes-20261227/ 更新 MANIFEST，mesh-only 不触发 CI）

| 件 | 字节 | sha256 | 复跑命令 |
|---|---|---|---|
| star-freeze-20261227.md | 3841 | 6d2a296513728dd757a13534b275ad52b4c3429585ad7f805defba513f2014fb | 读件（冻结窗判定表，技术四件绿、差指挥官两裁） |
| morning19-20261227.md | 3532 | a5874b758c1a08f35f9547083de882ad765d30dcf7f4d411408209d1e49f1ae1 | 读件（晨包19，09:05 真数） |
| knock2-prep-20261227.md | 5012 | 91b85706e9019b174e7ea86c9ac093a43f429124e69b47eb7c210f541db9167b | 读件（09:30 二敲草稿，未发送） |
| accept-track-20261227.md | 16343 | 3d2221565a44682bc5109f4e5058c4ba06bd729722f41a5f5672671029c5c589 | 读件（MANIFEST 133 件验收追踪，销账 0） |
| dual-1002-prep-20261227.md | 5344 | 8ff17132cf796286396b1217ea9e812a6fc5bd44d2c26c56f3c0312f4fc63047 | 读件（10:02 双账格判定表，不手动 checkpoint） |
| ruling-track-20261227.md | 5519 | c66ea8c3c0bf5f2c515319f784e87989d3b8114eced2420ad8ea5e05aa8aed0c | 读件（裁定十二件全 pending 追踪） |
| cockpit-patch-20261227.md | 4444 | 07d209e4bc46b8a020eb0ea3d0345bea7e7ef280a6cd2bfe71d12f10e6e06c86 | 读件（本体三偏差补丁序判定表） |
| weekly-review-20261227.md | 5002 | 89befd40421e7c115cf33c3d2c20ba1ab85adc9e15531cee19e499e048dd04d6 | 读件（11:46 周审判定表，只读不删） |
| embedding-0930-20261227.md | 2378 | 8295f614f798b20f75d4cd7e9d761149c264181ac989a78e543e2abfd8b64818 | 读件（09:19 探针 recall HTTP 400、仍 DEGRADED） |

## 注明

- 本清单本身随批推仓（生成后字节/sha 以推仓时 MANIFEST 复算为准）。
- 推仓前主席以 mtime/sha 复核，sha 变重算对应行；其后新交付另起第九批。
- 全部本地件未部署、未收费 sellable=0、charging=false；embedding 仍 DEGRADED，书办 250 闭合 0，备份四证仍 0/4（今日包落仓不升证）。

边界：只盘点落清单，未推仓、未发信、未改本体、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0。
开关账开工行 2026-12-27T09:20:21+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
