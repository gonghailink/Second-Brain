# S5 失败可见合并施工放行对版核查 next27 证据（2026-12-22）

接口卡五栏（开工前写死，与核心文件头同文）
- 输入: 施工面台账(merged-construction-release-next26) + 最新放行面对版台账(merged-release-recheck-next27)（只读实读，不抄数；链名全长超255字节上限，本件文件名缩短为 merged-construction-release-next27-crosscheck，next…next26已在册故加next27防覆盖）
- 输出: 施工面×最新放行面四项对版 + 条件10（已备4/缺口6）+ 边界全 false
- 字段: conditions/constructionSlots/releaseConditions/checks/slots/gapConditions/package/pendingExcluded
- 错误态: 任一源缺失/漂移/未裁4混入/夸大已施工已放行 → breach 记录且不施工
- 验收数: matched=4 drift=0 条件10已备4缺6 景0/4 四证0/4 constructionReady=false

唯一操作人 liudi-s5；只读核查，不改 workflow、不碰凭证、不购买、不点火、不采集、不部署、不自销账。只有接近完美解决问题才定版，本件提案口径未定版。归件：器官 backup。

## 推进一格
- 同名先查 `merged-construction-release-next27` 施工前计数 0 未覆盖；快照 `~/.cache/s5-failvis-merged-construction-next27-bak/`（2 件源台账）。
- 施工面（construction-release-next26）×最新放行面（release-recheck-next27）对版四项实算（未裁4排除／范围2项2文件／景0/4+裁定null+四证0/4／施工槽重数10已备4缺6），实读两台账不抄数，matched=4、drift=0。施工槽按施工面自身 conditions 重数，不沿用其内嵌旧 constructionSlots。源常量逐项核对无自比自（施工源 next26／放行源 next27／本件台账 next27 为不同文件）。
- 条件10已备4：release-face-aligned、excluded-match、items-files-match、construction-slots-recount。
- 缺口6逐名：release-ready（releaseReady=false、released=false）、scenes-passed（景0/4）、operator-seat（唯一操作人未点名、施工席≠放行席未落位）、push-card（一卡 proposed=1 registered=0）、rollback-plan（回滚方案未登记）、registration（2项登记未发生）。
- 规则提案：两面对版≠可施工；放行下+景过4/4+唯一操作人点名+一卡登记+回滚方案+2项登记才可提整包施工；施工席≠放行席；放行≠验收≠施工；未放行先施工/自施工/夸大/重复施工 breach；单项过不施工整包；未裁4混入 breach。失败可见一处未修，景0/4。
- 边界不变：四证0/4、constructionReady=false、constructed=false、releaseReady=false、released=false、ruling=null、executed=false、nearPerfect=false。

## 验证
- 本件 28 pass / 0 fail（含篡改10例）；回归最新放行面 release-recheck-next27 28/0 未破。

## 实物（comms-methods/）
- 核心 backup-failure-visibility-merged-construction-release-next27-crosscheck-2026-12-22-core.mjs 6,974B sha256 383d5250
- 验证 verify-backup-failure-visibility-merged-construction-release-next27-crosscheck-2026-12-22.mjs sha 6a98be59：28/0
- 台账 backup-failure-visibility-merged-construction-release-next27-crosscheck-2026-12-22.json 3,186B sha 60eff17c，CLI --ledger 实跑生成

待指挥官裁：缺口6关闭序（放行/景跑/唯一操作人/一卡/回滚/登记）、对版核查是否入施工前必跑（接近完美时定版）、施工时点。付款/升级涉钱升 James。
