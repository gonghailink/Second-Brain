# 备份真活核查 · S4（2026-12-27）

代码 `liudi-backup-real-s4-1227`，S4。不自销账，待验收。不删包、不收费、未解密、未同步、未演练。

开工登记：begin ack 2026-12-27 12:45:09、taken 12:45:10 北京时间，延迟 12.24 秒，latency_unknown=false，开工行 12:45:11 已落开关账。

## 判定（12:45 亲核）

**包面过：32 包、最新今日 2026-12-27、staleDays=0，历史真缺 4 天不补造。R2 冷备份最新两包已补传（指挥官信源，本席无 R2 直读路径未亲验）。四证仍 0/4：解密复验未做、异地证据不齐（无 etag 值/哈希回读原文）、不可变未证、演练 blocked。包面过≠四证过，真数未翻。**

## 亲核真数（本席实跑）

- 告警 runner `~/hooks/scripts/backup-missing-day-alert-runner.mjs` 12:45:40 北京时间亲跑 exit 0：today=2026-12-27、packs=32、latest=2026-12-27、staleDays=0、missing=[2026-11-27, 2026-12-11, 2026-12-20, 2026-12-24]、alerts=[missing-recent]、suppressed=true、source=origin/main、headSha=cf6df64c…、ruling=CMD20261223077。
- 仓内 `sb434/backups/` 亲点 32 件 `brain-YYYY-MM-DD.json.gpg`，区间 2026-11-22 至 2026-12-27，与 runner packs/latest/missing 逐项对版零漂移。
- 最新包 `brain-2026-12-27.json.gpg` 528,795B，sha256 `ec9a6e7167b2477ecb695cb34e4359b2d5e4b28462f255c50dab88f199ead7a7`（与 10:29 午核同值，无回退）；次新 `brain-2026-12-26.json.gpg` 528,797B，sha256 `9127d81dd8a7c747d2b2c6d7202e79dd6dd1494dc1739d6113ecafb8e58b8547`。
- `backupcheck_code.py` 亲跑 exit 0：selftest 17/17、packs=32、latest=2026-12-27、certs=0/4、closed=False、evolve_sealed=True。判定逻辑能跑，合成不抬证。
- 仓头 sb434 fetch 后 origin/main=`cf6df64c`（LIUDI semantic reseal29），其下 `e25b7550` CMD464。

## R2 冷备份（指挥官信源，标来源）

- CMD445：R2 最新原 2026-12-22、本地到 12-27、四包未入 R2、keep-2 未执行存 5。
- CMD449：12-26/27 两包已补传 R2，stat etag 双对版，最新 12-27 落后清零，未删旧。
- CMD450：12-23/25 从未入 R2、已被最新两包取代无需补；旧 5 包待删报批（删除保留域，未批不动）；定因：同步从未自动化、靠手工。
- 本席缺口：本地无 R2 直读脚本/路径，etag 值与 R2 侧哈希不在信中，本席未亲验 R2 现状。异地证候选成立、证据不齐，不升证。

## 四证现状（逐件，不捆绑）

| 证 | 现状 | 缺什么 |
|---|---|---|
| ① 解密复验 | 未做（合成 13/13 不算） | 最新真包隔离解密+产物逐件 sha 对清单；唯一操作人待排，凭证只在进程内存 |
| ② 异地同步 | R2 最新两包补传 etag 对版（CMD449/450 信源） | etag 值/R2 哈希回读原文入账；同步自动化（现手工，断因已定）；旧 5 包删待批 |
| ③ 不可变 | 未证 | 对象锁/版本保留设置回读+删改被拒实测（只测副本） |
| ④ 恢复演练 | blocked | 等①过+隔离环境，演练不碰生产 |

- 18:00 复查口径不变：只核包面无回退（包数≥32、最新当日、sha 可复算），不代替四证。
- 下一件真活建议：同步自动化（手工是断因）+ R2 回读值入账，两件齐②证才可判；删旧 5 包等批，不先删。

## 边界

只读亲跑 runner+自测+包目录亲点+仓头/信件核读。未解密、未同步、未删包、未改本体、未部署、未收费、未推仓、未发信、未碰凭证/D1。sellable=0、charging=false、true_number_flipped=false。
