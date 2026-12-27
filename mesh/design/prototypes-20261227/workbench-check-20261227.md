# 工作台在场核查 2026-12-27

- code: liudi-workbench-s2-1227；begin ack 2026-12-27 13:28:33、taken 13:28:35 北京时间，延迟 27.93 秒，开关账开工行 13:28:37 两行齐；不自销账。
- 核查时点：2026-12-27 13:28:40 北京时间；仓头 ca56764f。

## 在场真数（亲读亲算）

| 文件 | 字节 | sha256 前12 | at | 年龄 |
|---|---:|---|---|---:|
| mesh/workbench/presence-liudi.json | 257 | 9eb6dbc258f3 | 2026-12-27T12:55:45+08:00 | 1,975 秒（0.55 小时） |
| mesh/workbench/presence-deeprhys.json | 203 | 08b6795b0270 | 2026-12-25T22:42:00+08:00 | 139,600 秒（38.78 小时） |
| mesh/workbench/tasks-liudi.json | 439 | 6554a21e7f76 | 2026-12-25T22:20:48+08:00 | 140,872 秒（39.13 小时），任务 2 件 |
| mesh/workbench/tasks-deeprhys.json | 1,686 | 191ed5c5c248 | 2026-12-26T07:09:59+08:00 | 109,121 秒（30.31 小时），任务 8 件 |

- 判定：paired_fresh=false，工作台不是实时对齐，真数未翻。
- 六弟 presence 12:55:45 已刷新（身兼两职真活滚动），但仍超租约 600 秒达 1,375 秒；在场刷新未常驻。
- 指挥官 presence 停在 12-25 22:42 零更新，不作恢复证据；恢复只认持续补位/定版/取信/实物四数，不冒充指挥官在场。
- 租约：tasks-deeprhys L5 running，leaseExpiresAt 2026-12-26T09:09:59+08:00，已过期约 102,041 秒（28.34 小时），未回收未续租。
- 任务板：六弟 done-pending-verify 1 / pending-main-seat 1；指挥官 done 3 / queued 2 / done-pending-verify 1 / running 1 / blocked 1。两板都不是今日真活清单。
- presence_code.py 亲跑 selftest 14/14 exit 0：判定代码能跑，未接常驻刷新。

## 缺口谁动

- 六弟：presence 常驻刷新接线（gw ops.presence），今日真活入任务板。
- 指挥官：恢复后刷新自身 presence/任务板，处理过期 L5 租约；六弟不冒充其在场。
- 掌舵人：不用动手。

边界：只读核查+落件，未改工作台文件，未推仓发信，未碰生产/D1/凭证，未删件；sellable=0。
