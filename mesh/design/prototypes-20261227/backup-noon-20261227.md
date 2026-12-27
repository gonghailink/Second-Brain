# 备份午检准备 · S6（2026-12-27）

代码 `liudi-backup-noon-s6-1227`，S6。不自销账，待指挥官验收。只读准备，不拉包、不解密、不同步、不演练。

开工登记：ack 2026-12-27 08:53:20、taken 08:53:21 北京时间，真延迟 20.85 秒，latency_unknown=false，开工行 08:53:23。

## 判定（08:54 亲核）

**包面与 07:16 备份十一核逐项对版零漂移：31 包、最新 2026-12-26，历史真缺 4 天（2026-11-27、12-11、12-20、12-24）不补造；今日包未到 12:00 主查落包时点，staleDays=1 与 missing 含今日是跨午夜机械结果，午检前不作真缺结论。四证仍 0/4（CMD429 权威口径），合成演练 13/13 不升真证。**

## 亲核真数

- 告警 runner `~/hooks/scripts/backup-missing-day-alert-runner.mjs` 08:54:20 北京时间亲跑 exit 0 原文：`today=2026-12-27、packs=31、alerts=[stale, missing-recent]、missing=[2026-11-27, 2026-12-11, 2026-12-20, 2026-12-24, 2026-12-27]、staleDays=1、latest=2026-12-26、suppressed=true、source=origin/main、headSha=e1f8e23c…、recipients=[commander, liudi]、ruling=CMD20261223077`。
- 仓内包目录 `sb434/backups/` 亲点 31 件 `brain-YYYY-MM-DD.json.gpg`，区间 2026-11-22 至 2026-12-26 共 35 天，缺 4 天与 runner missing 历史项逐日对版；最新包 `brain-2026-12-26.json.gpg` 528,797B。
- 仓头 sb434 fetch 后 HEAD = origin/main = `e1f8e23c`（batch5 prototypes pushed），与派单仓头一致，工作树脏 0。
- triad all PASS（manifest 2、bad=0、registry=2）；REFERENCE 24,699B、子弹头 grep 1（canonical f542821 根治版，09:00 整点镜像后验根治）。
- `backup_decrypt_prep.py --selftest` 亲跑 exit 0，13/13；合成全过，真四证仍 0/4：解密复验未做、异地仍 2026-12-17 包、不可变未证、演练 blocked。旧 `backup_night.py` 输出 1/4 系过期口径，不采用。

## 12:00 主检判定表（到点照表判，不临场改口径）

挂载点 B 本地 cron 12:00 主查 + 18:00 复查（runner 头注，落包时点后防误报），收件席指挥官+六弟。到点亲跑 runner + 仓内包目录亲点，两面同数才落判定：

| 情景 | runner 应见 | 判定 | 动作 |
|---|---|---|---|
| 今日包已落 | packs=32、latest=2026-12-27、staleDays=0、missing 只剩历史 4 天 | 过（包面） | 记包号+字节+sha256 入晨/日报；四证仍 0/4 不翻数；18:00 复查只核无回退 |
| 今日包未落 | packs=31、latest=2026-12-26、staleDays=1、missing 含 2026-12-27、suppressed 不再压 | 不过·真缺候选 | 不补造包；查落包链（定时任务/推仓/权限）报卡点给指挥官，18:00 复查仍缺升真缺事件合并报掌舵人 |
| 包已落但异常 | packs/latest 对版但字节异常、sha 与清单不符、包名日期错位 | 待补·停 | 不解密不覆盖，保留原包证据，报指挥官排唯一操作人核，禁双操 |
| runner 与目录不一致 | 两面 packs/latest/missing 任一不同 | 待补·口径漂移 | 以仓内目录亲点为准复算，runner 口径报修，不用不一致数下结论 |
| 仓头已推进 | headSha 非 e1f8e23c | 正常滚动 | 记新仓头+新信，包面判定照上四行，不因仓头动改包判定 |

- 证据留存：runner 原文整行、包目录清单、最新包字节+sha256、仓头、判定行（过/不过/待补）一并落件；件数不算开发，验收才销账。
- 四证与包面分开判：今日包落仓只动包面，四证（解密复验/异地同步/不可变/演练）逐件证据齐才升，缺一保持 0/4；真包复验唯一操作人待指挥官排格，凭证只在用时进程内存自取。
- 掌舵人不用动手；保留域（凭证/删除/对外承诺）午检不碰。

## 边界

只读亲跑 runner + 自测 + 包目录亲点 + 仓头/triad/REFERENCE 亲核，未拉真包、未解密、未同步异地、未演练、未删件、未推仓、未发信、未碰凭证/D1、未弹新卡。delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED（08:33 探针 HTTP 400）。
