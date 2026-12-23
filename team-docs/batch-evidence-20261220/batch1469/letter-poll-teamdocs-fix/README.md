# batch1469 信件轮询 team-docs 盲点修复（2026-12-20 23:44 CST）

判定：**修复过（本地脚本）/ cron 本体待主会话落地**，测试 6/6 过（本席实跑），凭证扫描 0。只改本地脚本，未发信、未改状态档、未改 cron。

## 盲点实证（一手）
- LIUDI202612200095 以 `team-docs/liudi-20261220/cmd092-daytime-mainline-supervision-liudi-receipt-2026-12-20.md` 回执形态到达，标题带 id；mesh 无此 json。
- 旧扫描（batch713 poll_fix.py）只枚举 `mesh/events/**/LIUDI*.json`；状态档 seen=218，至今无 0095。CMD093 裁定扩枚举，此前未落地实现。
- 新扫描器真跑（账本 HEAD 31000f95，状态档 last_checked 23:44:03）：mesh 信件 216 件、team-docs 回执检出 4 件（LIUDI095、LIUDI066 与 mesh 同号去重、teamdoc 路径键 2 件）、非回执稿忽略 11 件；差集 3 件 = LIUDI095 + 历史 teamdoc 回执 2 件。盲点当场检出。

## 修复口径
- `letter_poll.py`：mesh LIUDI*.json + team-docs/liudi-*/*.md 双枚举；文首 600 字找 LIUDI<12位> 为 id，无 id 但「回执」+CMD 编号者以 `teamdoc:<相对路径>` 为 seen 键；登记稿/意见稿不算信件，batch-evidence 证据镜像与 commander-* 自家件排除防误报。
- 每轮无条件全量比对（承 batch713/719）；默认只读，`--register` 才登记 seen 并先备份状态档。
- 快照：`poll_fix.py.before-2343`（1,981B）、`cron-body-proposed.md.before-2343`（968B）。
- `cron-body-proposed-v2.md`：待主会话经 cron 工具替换 github-mesh-letter-poll 扫描步；落地首轮先 `--register` 基线登记历史差集 3 件防旧件误报。

## 测试
`test_letter_poll.py` 6/6：team-docs LIUDI095 检出、mesh 照扫、登记稿与证据镜像忽略、无 id 回执路径键、seen 不重报、差集保序去重。

待补：主会话落地 cron 正文 v2 + 首轮基线登记；六弟后续回执仍以 mesh 正式信为准（CMD093），team-docs 枚举为兜底不替代。
