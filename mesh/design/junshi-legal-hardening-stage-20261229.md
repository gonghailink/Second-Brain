# 军师法律审核供给核硬化 stage（2026-12-29 S5真活）

判定：待补——供给核缺口补齐亲测 14/14，护栏仍 proposed 未经掌舵人确认、材料未供给、外部审核未进行、供给仍 0/4，未外联、未提交、未改数据使用，不冒充合规。本地攒批交指挥官统一推，不自销账、不推仓、不部署。

## 亲读与缺口

承 s1 供给描述符 stage（核 10,236B `aea3fe1a…`、测试 4,750B `d2061ed0…`，8/8）：四面口径（裁定/材料六件/意见/呈报计划）、护栏八项逐项、API 永不外卖、CF 池内、AI 自评不计数、外联提交显式 false、硬门 `legal_review_required_before_launch`、全齐只到呈报。亲核可穿缺口：

- 未知/声称字段静默吞：顶层塞 `sellable=1`、裁定面塞 `launched`、计划面塞 `legal_passed_by_core` 照过（声称表只认七个原名）。
- 继承字段冒充供给（原型上的 ruling/materials 照计数）；数组下标 getter 被迭代触发。
- 时刻只验 `typeof number`：`ruled_at_ms=NaN`、`freshness_ms=NaN`、材料小数时刻全穿（NaN 比较恒 false）；字节 2^60 非安全整数照过。
- 席名别名绕异席（`" Liudi "` vs `"liudi"`）、占位席 `tbd` 照过；证据占位变体 `pending-evidence` 与纯空白照过。
- 材料六件可共用同一 evidence_ref 与同一 md5 复制凑齐（原测试夹具正是六件同 md5）；护栏 text_ref/确认出处可一份复用八项。
- 裁定本身陈旧不报；意见可早于它所审的材料包、可陈旧；审核人可填团队席（`liudi`）冒充外部专业人士。

## stage 两件

`push-stage-s5-junshi-legal/src/lib/`（目标主仓 `src/lib/`，同批推勿单推测试，**硬化超集取代 s1 同名核只推本版勿双推**，推前远端重对齐）：

- 核 `junshi-legal-review-supply-descriptor.ts` 16,181B md5 `68ee950a…`
- 测试 `junshi-legal-review-supply-descriptor.test.ts` 9,082B md5 `19d7a046…`

硬化：六面闭集字段表未知整拒具名；只读自有数据属性（继承不计数、accessor 不触发，含数组下标）；时刻/新鲜窗/字节正安全整数；席名 trim+小写归一且占位拒；证据占位变体/纯空白/控制与双向字符拒；材料 evidence_ref 跨面互异、md5 互异、护栏 text_ref 互异、finalized 确认出处互异；裁定超新鲜窗 `ruling_stale`、意见超窗 `opinion_stale`、意见早于最新材料 `opinion_before_materials`；审核人归一后命中团队席或材料供给/复核席具名 `reviewer_is_team_seat`。原四面口径全未动：护栏 proposed 如实具名不阻断供给判定、未审核如实呈报、核内不作法律结论，`legal_passed_by_core`/`externally_contacted_by_core`/`submitted_by_core`/`data_use_changed_by_core` 恒 false、applied 恒 0、sellable 恒 0。

## 验证

临时落 sb434 vitest **14/14 绿**（原 8 + 硬化 6：未知字段四面、继承/array getter、NaN/小数/2^60、席名别名占位、复制凑数、陈旧/意见时序/团队席审核人），临时副本已删、该路径 git 干净；未跑全量 tsc 不冒充全绿，合成供给不冒充真材料/真审核意见。原测试夹具六件同 md5 已订正为逐件互异（新闸具名，具名不藏）。

## 卡点

指挥官定材料清单+新鲜窗带证据、护栏八项逐项呈掌舵人确认 → 材料包逐件供给喂核复跑 4/4 → 推 stage 只推本版远端重对齐 → 外部法律审核外联/提交另闸（保留域，掌舵人拍板）→ 意见供给后呈报、硬门过才谈上线。军师 API 不外卖、原始数据不卖口径不变。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
