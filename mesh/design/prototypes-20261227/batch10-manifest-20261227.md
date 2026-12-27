# 第十批清单 · 2026-12-27（S6，代码 liudi-batch10-manifest-s6-1227）

判定：第九批推仓（925703dd）后增量未推件 10 件盘点齐，主席照单推；不自销账，待主席推仓、指挥官验收。

- begin ack 2026-12-27 10:00:43 北京时间、taken 10:00:45，真延迟 26.89 秒，latency_unknown=false，开工行 10:00:47。
- 仓头亲核：派单仓头 925703dd（batch9 prototypes pushed）；fetch 后 origin/main 已推进到 4e9988a0（CMD436 blueprint rulings full text pushed for LIUDI084 drawing check），如实记；已推 MANIFEST 174 件。
- 口径：增量批（承 batch5–batch9 先例）——只列第九批后新交付、尚未入 MANIFEST 的件；夜核旧件不入批；状态/日志文件不推。本批 10 件合计 31331B，缺件 0。本清单随批推仓，推仓前主席以 mtime/sha 复核；其后新交付另起第十一批。
- 复跑亲验：`scripts/evac_shadow_pack.py --selftest` 12/12、`scripts/member_dev_proto.py --selftest` 8/8，均 exit 0，sellable=0。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（根治成立面）。

## 逐件（路径相对 wiki/，推仓落 mesh/design/prototypes-20261227/ 更新 MANIFEST，mesh-only 不触发 CI）

| 件 | 字节 | sha256 | 复跑命令 |
|---|---|---|---|
| legal-track-20261227.md | 3652 | be0a0aa6ef63d914a70a099037255b281ad3100b3e9f275c831f7136b75671bc | 读件（12法律闸追踪，自检≠审核） |
| matrix-track-20261227.md | 3648 | d3fd5bd9e889292b3b584f2611787dbb75bb6bfc2745def77c70d38c43157d11 | 读件（矩阵三面两判，A补丁待裁） |
| oauth-track-20261227.md | 2694 | d23913dfed158ca76b6ae00c5aebc2152e551871d8d694e7fcd845a4d9e35db5 | 读件（OAuth唯一可签mcp:read白名单五件） |
| scripts/evac_shadow_pack.py | 7211 | 059cc1f4e74efc9b8319f89ea38d34ce1200606ed508b9d2b6a6a8583cfdf5c9 | `python3 scripts/evac_shadow_pack.py --selftest`（12/12） |
| evac-shadow-20261227.md | 2362 | 81d8894cfee98c67063fffea377aedf7f3a5e8bc9bd4ceb7040aa9bd0a2ac7a3 | 读件（撤离影子对账施工包，本地不碰生产） |
| drawing-check-20261227.md | 2504 | f0e15e4ef1057baa4198229d435c6f716051c15800bfc0d2bbcca5aab7f51211 | 读件（最新图纸核对，CMD436全文已推仓） |
| evac-step3-prep-20261227.md | 3749 | 96b1c62dad3403d7426efe352da96da50578579d9c218d379f66650275a2eef9 | 读件（撤离第3步拉线准备） |
| scripts/member_dev_proto.py | 1785 | b1796ce095d8fe0a1a2ab1e835be9a8a9d060fa3ea9d3f90a9afb0eed72b41ad | `python3 scripts/member_dev_proto.py --selftest`（8/8） |
| member-dev-20261227.md | 1505 | 7346c10696b9ee4c06d408563ef2682e0e0bc51d21cc9ef6f5e31475919c19da | 读件（会员系统开发样机） |
| commander-reply-20261227.md | 2221 | b686dc6b7c0d80b8ef53e75d60b9b685a2a75ebefe2205354aaa4b2ea4828555 | 读件（指挥官回信证据） |

边界：只盘点落清单，未推仓、未发信、未改本体、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
开关账开工行 2026-12-27T10:00:47+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
