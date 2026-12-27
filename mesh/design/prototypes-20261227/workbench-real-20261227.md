# 工作台真活核查 2026-12-27

- code: liudi-workbench-real-s1-1227；begin ack/taken 2026-12-27 12:55:12 北京时间，延迟 17.81 秒，开关账开工行 12:55:13；不自销账。
- 核查时点：2026-12-27 12:55:12 北京时间；仓头 20c23b3f（12:54:58 LIUDI summary），六弟席实际在推信滚动。

## 两席在场/租约真数（亲读亲算）

| 文件 | 字节 | sha256 前16 | at | 年龄 |
|---|---:|---|---|---:|
| mesh/workbench/presence-liudi.json | 243 | f96c62ced08d82e0 | 2026-12-27T09:04:25+08:00 | 13,847 秒（3.85 小时） |
| mesh/workbench/presence-deeprhys.json | 203 | 08b6795b027050bb | 2026-12-25T22:42:00+08:00 | 137,592 秒（38.22 小时） |
| mesh/workbench/tasks-liudi.json | 439 | 6554a21e7f760e6a | 2026-12-25T22:20:48+08:00 | 138,864 秒（38.57 小时），任务 2 件 |
| mesh/workbench/tasks-deeprhys.json | 1686 | 191ed5c5c248ae60 | 2026-12-26T07:09:59+08:00 | 107,113 秒（29.75 小时），任务 8 件 |

- 两席 presence 都写 status=working，但都远超租约 600 秒：六弟超 13,247 秒、指挥官超 136,992 秒。paired_fresh=false，工作台不是实时对齐，不得称两席在场新鲜。
- 六弟实际在干（仓头 12:54 推信）但 presence 停在 09:04「等回信验收」——在场面与真实工作脱节，刷新机制未常驻。
- 指挥官 presence 停在 12-25 22:42，不作恢复证据；恢复只认持续补位/定版/取信/实物四数。
- 租约：tasks-deeprhys 唯一带 leaseExpiresAt 的 L5「工作台任务板推送准备」running，租约 2026-12-26T09:09:59+08:00 已过期 99,913 秒（27.75 小时），状态仍 running 未回收未续租。
- 任务板状态：六弟 done-pending-verify 1 / pending-main-seat 1；指挥官 done 3 / queued 2 / done-pending-verify 1 / running 1 / blocked 1。两板都不是今日真活清单（语义重封/撤离/贾维斯/备份未入板）。
- presence_code.py 亲跑 selftest 14/14 exit 0：判定代码能跑，但未接常驻刷新，真数未翻。

## 缺口谁动

1. 六弟（身兼两职）：刷新 presence-liudi + tasks-liudi 入仓，带当前真活与实物路径；此后每整批顺手刷新，不另起心跳刷件。
2. 指挥官：拉清单对版后刷新 presence-deeprhys + tasks-deeprhys，L5 过期租约回收或续租落字；降模型期间单队列，六弟代核不代写他的在场（不冒充）。
3. 裁定待补：新鲜阈值 A180/B330 未定版，租约 600 秒口径与阈值关系待指挥官恢复后裁；未裁前只报年龄真数，不下停摆结论（单路信号不判停摆，须与仓头信件实物合并判）。
4. 掌舵人不用动手。

## 判定

工作台本地面建成、判定代码能跑，但两席在场/租约/任务板全过期，paired_fresh=false，未部署实时对齐，真数未翻。sellable=0、charging=false。只读核查，未改在场文件、未推仓、未发信、未碰生产/D1/凭证、未删件。
