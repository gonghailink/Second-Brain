# S5 备份解锁集预备更新 v3 证据（2026-12-22，待指挥官验收，不自销账）

补的缺口：v2 实算覆盖缺口 C09/C14（无零后悔预备覆盖）；其后零后悔更新 v2 真建 Z9（心跳点名冲突核查，serves C09）/Z10（演练周期干跑，serves C14），晨包扩 25 组 67 件。本件把 Z9/Z10 映射进逐里程碑预备门并复算覆盖，v1/v2 原件不改不删。

实算：预备就绪 10/10；六里程碑预备门 ①Z1+Z8 ②Z1+Z2+Z8+Z9 ③Z1+Z2+Z3+Z8+Z9 ④Z5（owner 恒 james）演练 Z1+Z2+Z3+Z4+Z8+Z9 演练周期 Z1+Z2+Z3+Z4+Z8+Z9+Z10；覆盖 uncovered=[]、prevUncovered=[C09,C14] 逐名保留、floatPrep=[Z6,Z7]；六里程碑全 locked；源新鲜度晨包 stale-refreshed（21115→23493B）如实刷新，v2/零后悔 v2 为 new-source；合成模拟 partial→partial、全裁→unlocked-pending-execution-ruling、executionAllowedAfterFull=false。覆盖补齐≠解锁≠放行。

实物（comms-methods/）：
- backup-unlock-set-prep-update3-core.mjs 7,074B sha256 5dcef33c
- backup-unlock-set-prep-update3-plan.mjs 1,458B sha e0033bdd
- backup-unlock-set-prep-update3-2026-12-22.json 10,701B sha 34ad88da（generatedAt 随重跑变）
- verify-backup-unlock-set-prep-update3.mjs 4,205B sha 6813d9a5：两遍 30 pass / 0 fail（含独立覆盖复算、状态机无信 id 恒 locked、校验器拒 9 类）；回归解锁 v2 21/0、零后悔 v2 36/0 未破。

边界：ruling=null、executed=false、executionAllowed=false、四证 0/4、recoverableProven=false、productionReady=false、amount/durationDays=null；不拉真包、不碰凭证、不购介质、不开户绑卡、不删文件、未部署。

待指挥官裁：v3 覆盖口径确认、最小解锁集口径、裁定信字段定版、部分裁定登记落点、零后悔正式执行确认与顺序；J01/J03 与介质三决策归 James（钱只列不买）。
