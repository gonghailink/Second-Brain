# 第九批清单 · 2026-12-27（S4，代码 liudi-batch9-manifest-s4-1227）

判定：第八批推仓（05dfc3f2，LIUDI082 二敲+batch8）后增量未推件 9 组 18 件盘点齐，主席照单推；不自销账，待主席推仓、指挥官验收。

- begin ack 2026-12-27 09:43:56 北京时间、taken 09:43:57，真延迟 30.38 秒，latency_unknown=false，开工行 09:43:59。
- 仓头亲核：sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8 prototypes pushed），与派单仓头一致，工作树干净；已推 MANIFEST 156 件对版。
- 口径：增量批（承 batch5–batch8 先例）——只列第八批清单生成（09:20 北京时间）后新交付、尚未入 MANIFEST 的件；夜核旧件不入批（刷件风险，件数不算开发）；状态/日志文件（hot.md、log.jsonl、__pycache__ 等）不推。本批 18 件合计 51,104B，缺件 0。
- 复跑亲验：`scripts/usage_meter_patch_proto.py --selftest` 8/8、`scripts/skill_frontmatter_proto.py --selftest` 31/31，均 exit 0。
- 注：`scripts/usage_meter.py` 为主席已套用的 extra 双认式修复版（中英两式，09:33 套用），随批入仓留证；10:02 格自然落账 extra 非 null 才算恢复，旧三格 null 不回填。
- 旁证：triad all PASS；REFERENCE 24,699B 子弹头 grep 1（根治成立面）。

## 逐件（路径相对 wiki/，推仓落 mesh/design/prototypes-20261227/ 更新 MANIFEST，mesh-only 不触发 CI）

| 件 | 字节 | sha256 | 复跑命令 |
|---|---|---|---|
| usage-meter-20261227.md | 2915 | 17c0be25fb5582a1d95be04b30f56717808b76710f601fe0904ec17cd519fbf0 | 读件（extra null 根因：读数行切英文、中文正则失配） |
| evac-real-20261227.md | 5002 | 7474fd4d7efb1ad4eb044e6e4f4fb8004870e1beeb99f98d17b2557814958768 | 读件（撤离真只读对账判定表，不碰生产） |
| groups-body-20261227.md | 2927 | 53c0123be5982a2db890f6ead6ea8ad09fdb0c2104e95fdb30ad816744922629 | 读件（两群进本体判定表，差排格唯一操作人） |
| backup-cert-20261227.md | 4271 | 1c1494b41c613d7f2b277382fe750d5be67b6a1b1df110446c9bca9947dcd400 | 读件（备份四证判定表，四证仍 0/4） |
| reply-watch2-20261227.md | 2558 | 81626218327fa830497bc5216170d9c08a3cf91810dd325d13b8afe418713a98 | 读件（回信守候二，恢复四判证据） |
| blind-track-20261227.md | 2947 | b490fe719f0567400be1219df7dcf6f8c76db76fc55023ddb62cc7c3e1cda31c | 读件（盲40 判分判定表，不答题不开封） |
| skill-frontmatter-20261227.md | 2839 | d2c751ce181e7df693428da73ba9304e30a668ab78de20c6dfe98cd1f003801a | 读件（6 件无 frontmatter 补丁样机，未套用） |
| catalog-track-20261227.md | 5915 | 0d0210facc4400412ac7b8a639c9131db2ccb833a64350415786de18e54714d4 | 读件（214 卡缺口追踪，bite162/mismatch1） |
| trial-slots-20261227.md | 2730 | 39e5dde22b3da3711780f8c4e79d4728848624ac7f4ef0569c59e5bafc0c1733 | 读件（三引擎试跑四槽判定表，四槽全空拒跑） |
| scripts/usage_meter_patch_proto.py | 2271 | 0f74092604daef6de552da13da6e5b4ccccd5d8f736810291f96b1bfc78f12df | `python3 scripts/usage_meter_patch_proto.py --selftest`（8/8） |
| scripts/skill_frontmatter_proto.py | 4022 | 6fbb5df17e5b5185afefbd56c3479b02ae5cd0462812ea97b52550bdfcc8f120 | `python3 scripts/skill_frontmatter_proto.py --selftest`（31/31） |
| scripts/usage_meter.py | 9795 | 9eb3093887320e003cffe320c3f48ac7313234f551ebafcef6b98116901e218a | 主席已套用双认式修复版，10:02 格验恢复 |
| skill-frontmatter-patches/all_language_retrieval.patch | 385 | aadbdefb52ee9dbc179b4f84301f6e8865bf1322a615c5b27eeea8ce17956736 | 补丁样机（未套用） |
| skill-frontmatter-patches/approval_channel_discipline.patch | 492 | dcfcab5b908abbc8977a47e550fd980986b065e235380bc821a6049c72febb73 | 补丁样机（未套用） |
| skill-frontmatter-patches/external_skill_fusion.patch | 429 | 2caeb1a72183bfdedeff73a746411cf34914791a8ff9de641309eaa40e41aa54 | 补丁样机（未套用） |
| skill-frontmatter-patches/immediate_implementation_dispatch.patch | 540 | 0fc8c97753462087eecd6db1c3d28d95c2c284aefeafeb1110ee411267f6eb01 | 补丁样机（未套用） |
| skill-frontmatter-patches/metered_database_read_guardrail.patch | 452 | cc05f48eee7393fbcf09752e32fc762be7a0a9b80461a453d161f27a192d1928 | 补丁样机（未套用） |
| skill-frontmatter-patches/obsidian-wiki-brain.patch | 614 | 024b650bbe5d7ed28fc321959d0048dafc45466e749fa5bbb6504bedc01efb13 | 补丁样机（未套用） |

## 注明

- 本清单本身随批推仓（生成后字节/sha 以推仓时 MANIFEST 复算为准）。
- 推仓前主席以 mtime/sha 复核，sha 变重算对应行；其后新交付另起第十批。
- 全部本地件未部署、未收费 sellable=0、charging=false；embedding 仍 DEGRADED，书办 250 闭合 0，备份四证仍 0/4，真数 0/118、三锁 0/17。

边界：只盘点落清单，未推仓、未发信、未改本体、未部署、未收费、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0。
开关账开工行 2026-12-27T09:43:59+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
