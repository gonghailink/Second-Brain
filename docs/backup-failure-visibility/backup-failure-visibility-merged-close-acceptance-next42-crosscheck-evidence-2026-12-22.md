# S5 失败可见合并销账对版核查 next42 证据（2026-12-22）

接口卡五栏（开工前写死，与核心文件头同文）
- 输入: 销账面台账(close-acceptance-next41) + 最新验收面对版台账(acceptance-construction-next42)（只读实读，不抄数；链名全长超255字节上限，本件文件名缩短为 merged-close-acceptance-next42-crosscheck，源台账全名见核心常量）
- 输出: 销账面×最新验收面四项对版 + 条件10（已备4/缺口6）+ 边界全 false
- 字段: conditions/closeSlots/acceptanceConditions/checks/slots/gapConditions/package/pendingExcluded
- 错误态: 任一源缺失/漂移/未裁4混入/夸大已销账已验收 → breach 记录且不销账
- 验收数: matched=4 drift=0 条件10已备4缺6 景0/4 四证0/4 closeReady=false

唯一操作人 liudi-s5；只读核查，不改 workflow、不碰凭证、不购买、不点火、不采集、不部署、不自销账。
只有接近完美解决问题才定版，本件提案口径未定版。归件：器官 backup。

## 推进一格
- 同名先查 `merged-close-acceptance-next42` 施工前计数 0 未覆盖；快照 `~/.cache/s5-failvis-merged-close-next42-bak/`（2 件源台账）。
- 销账面（close-acceptance-next41）×最新验收面（acceptance-construction-next42）对版四项实算（未裁4排除／范围2项2文件／景0/4+裁定null+四证0/4／销账槽重数10已备4缺6），实读两台账不抄数，matched=4、drift=0。销账槽按销账面自身 conditions 重数并与其内嵌 closeSlots 对平，不沿用旧数。
- 源常量逐项核对无自比自：销账源 next41／验收源 next42／本件台账 next42 为不同文件；核心三常量与验证 load 三行逐行核对无误，派生用占位法定向替换未连带 bump。
- 条件10已备4：acceptance-face-aligned、excluded-match、items-files-match、close-slots-recount。
- 缺口6逐名：acceptance-ready（acceptanceReady=false、accepted=false）、scenes-passed（景0/4）、ruling-ref（ruling=null）、close-seat-separation（销账席未点名）、ledger-writeback（开关账销账回写未登记）、commander-acceptance（指挥官验收未下）。
- 规则提案：两面对版≠可销账；验收下+景过4/4+裁定引用在册+销账席≠施工席/验收席+开关账回写+指挥官验收才可提整包销账；验收≠销账；未验收先销/自销/夸大/重复销账 breach；单项过不销账整包；未裁4混入 breach。失败可见一处未修，景0/4。
- 边界不变：四证0/4、closeReady=false、closed=false、acceptanceReady=false、accepted=false、ruling=null、executed=false、nearPerfect=false。

## 验证
- 28 pass / 0 fail（含篡改10例），记账后回读复跑28/0；回归销账面 next41 28/0、验收面 next42 33/0 未破。

## 待指挥官裁
缺口6关闭序（验收/景跑/裁定引用/销账席分离/开关账回写/指挥官验收）、对版复核是否入销账前必跑（接近完美时定版）、销账时点。付款/升级涉钱升 James。
