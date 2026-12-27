# 第七批清单 · 2026-12-27（S3，代码 liudi-batch7-manifest-s3-1227）

判定：第六批推仓（40c02ec6）后增量未推件 9 组 12 件盘点齐，主席照单推；不自销账，待主席推仓、指挥官验收。

- begin ack 2026-12-27 09:05:00 北京时间、taken 09:05:02，真延迟 22.17 秒，latency_unknown=false，开工行 09:05:03。
- 仓头亲核：sb434 fetch 后 origin/main=`37a6cbb1`（presence heartbeat liudi 09:04），其前 `f2d08193` 今日备份包 brain-2026-12-27.json.gpg 已落、40c02ec6 第六批、e1f8e23c 第五批；与派单仓头一致。已推 MANIFEST 133 件对版。
- 口径：增量批（承 batch5/batch6 先例）——只列第六批清单生成后新交付、尚未入 MANIFEST 的件；夜核旧件不入批（刷件风险，件数不算开发）；状态/日志文件（hot.md、log.jsonl、.ack-taken.json 等）不推。12 件合计 47,923B，缺件 0。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（09:00 整点镜像后仍在，根治成立面，reference-0900 件内详）。

## 逐件（路径相对 wiki/，推仓落 mesh/design/prototypes-20261227/ 更新 MANIFEST，mesh-only 不触发 CI）

| 件 | 字节 | sha256 | 复跑命令 |
|---|---|---|---|
| knock-watch-20261227.md | 2560 | 023838b86de237059db2b616c382abe659f30493f5dad7aed7942455fa56c910 | 读件（08:47–08:52 敲席窗口证据） |
| skillcenter-20261227.md | 3632 | f32bfdf2e87ae90b4d364e004b6d48f72158dec73079d56562b666a225a1d47a | 读件（技能 77=18+59 盘点） |
| backup-noon-20261227.md | 4088 | 1cc077ce206af7a756516789166c0310d48707762de8f91d25950ed688e6c3a3 | 读件（12:00 主检判定表；今日包已落 f2d08193，包面以 12:00 主检为准） |
| workbench-space-20261227.md | 4357 | 4d8022d69bfc5086c64ea588fa755e485777471c59a7a1b064cb1fd077ca6974 | 见脚本行 |
| workbench-space-refresh-20261227.json | 3644 | 6fcd840e0c31b60351a41577b9d9a8bd57d3cb265e07e25e31b95a63aa0158f5 | 读件（刷新包快照 08:55:58） |
| scripts/workbench_space_refresh.py | 10306 | f5b3f256b851915c2dbfccdd46255a4fb868ce928c56a487bec390de365195dd | `python3 scripts/workbench_space_refresh.py --selftest`（本席亲跑 16/16 exit 0） |
| ci-alarm-prep-20261227.md | 2521 | e44c0b9f2509d66cdde3d8bda6f2897d5d52565b0cf6094ad4df42927c4ac6a2 | 读件（16:23 闹钟窗五条件） |
| reference-0900-20261227.md | 2033 | 7cb2bc8b3089093e5474ddde15a6f9690b44b2415ac1cfb1a52701e3860be1bf | 读件（09:00 窗三数） |
| reply-watch-20261227.md | 2667 | 35acb6fc06c98c16372542d669e93bebce6a3cf2b5489c7d5a33b2cd387f0110 | 读件（回信守候证据） |
| d1-noon-20261227.md | 3275 | 1fa1650970e3faab54221da7f8328daf7289af5484d53a9a59a4f2d2f155e274 | 见脚本行 |
| scripts/d1_noon_gate.py | 4020 | 95eb8197756c8945a606a856c872ee4875ef120d6018a9f369a8f8e1231fc49e | `python3 scripts/d1_noon_gate.py --selftest`（本席亲跑 pass=18 fail=0 exit 0） |
| gba-window-20261227.md | 4820 | 7414694d978aaf80a2dac45688a127d621ab46c422f46228ea119fddd834a379 | 读件（12-28 08:00 首窗判定表，窗前不 dispatch） |

## 注明

- 本清单本身随批推仓（生成后字节/sha 以推仓时 MANIFEST 复算为准）。
- 推仓前主席以 mtime/sha 复核，sha 变重算对应行；其后新交付另起第八批。
- 全部本地件未部署、未收费 sellable=0、charging=false；embedding 仍 DEGRADED，书办 250 闭合 0，备份四证仍 0/4（今日包落仓不升证）。

边界：只盘点落清单，未推仓、未发信、未改本体、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0。
开关账开工行 2026-12-27T09:05:03+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
