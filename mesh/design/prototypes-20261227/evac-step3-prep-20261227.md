# 撤离第三步施工包：总线拉线转调（单开关/旧面冻结/回滚）

- 代码：`liudi-evac-step3-s4-1227`（S4，2026-12-27）
- 仓头亲核：sb434 fetch 后 origin/main=`925703dd`（batch9 prototypes pushed），与派单仓头一致
- 指挥官已恢复（掌舵人 09:49 确认）；撤离第2/3步唯一操作人=六弟（CMD435），指挥官定序验收
- 边界：本地施工包，只准备不切生产；sellable=0、charging=false、真数 0/118

## 定版口径（不改字）

四系统：大脑/总线/会员系统/驾驶舱。支付=会员同一系统，档位/支付/权限开关全在会员系统；总线只拉线接线、读会员结论验票 fail-closed，不 own 判定；用户只在驾驶舱买套餐，会员系统地址不外露。第三步=总线本地判定删/停用，改拉线转调会员判定接口，单切判开关。

## 现状证据（本单亲核）

- 第3步骨架 `evac-step3-20261226.md` 4,230B 已入仓；`evac_step3.py --selftest` 本单亲跑 **16/16**：`switch=judge_source values=current|membership switch_count=1 permission_owner=membership_system bus_role=wiring_only address_exposed=false sellable=0`
- 回滚演练 `evac-rollback-drill-20261227.md` 3,187B；`evac_rollback_drill.py --selftest` 本单亲跑 **21/21**（原子翻转/旧面冻结/未归因与双写拒绝/崩溃半写恢复）
- 本体 `judge_source` grep（src+public）= **0**：生产未切、单开关未入本体，如实标
- 前置：影子对账合成 1,856 格全一致、变体 diff16 全归因 RESERVED_OFF_FACE；指挥官 728 影子（704/24）未亲核不冒充真数；生产 gw 只读核查路径待指挥官给

## 施工包（切判日照此序，逐件回读）

1. **单开关入位**：`judge_source ∈ {current, membership}` 二值原子翻转，全系统只许一个判定源；开关 owner=会员系统，总线只读开关值拉线。入位先以 current 落地回读，再谈翻转。
2. **转调接线**：总线 can_use 调用点改转调会员判定接口（输入 user/tool，输出 allowed/reason/tier/switch），总线本地判定逻辑停用不删（冻结只读）；转调失败 fail-closed 拒绝，不回落本地判定（防双判）。
3. **旧面冻结**：旧判定面冻结只读、停写；会员侧为唯一写源，任何时刻不双写。冻结面保留至第6步回读验收后由指挥官裁撤。
4. **回滚**：单开关翻回 current 即回滚，会员侧停写、旧面恢复判定；回滚演练 21/21 已备，崩溃半写自动恢复、version 逐翻递增。
5. **回读验收**：切后逐件回读——开关值=membership、转调命中日志、旧面写入=0、can_use 七面+call reserved_off 复核、驾驶舱无会员地址 grep=0；证据入仓待指挥官第6步回读，不自销账。

## 切判前闸（缺一不切）

- 真只读对账 unattributed=0（合成数不算，须生产只读路径到手后真跑）
- 矩阵 A/B 裁定落字（RESERVED_OFF_FACE 差异归因依赖此裁）
- 冻结窗+唯一操作人（六弟）点名、回滚演练当窗复跑过
- 掌舵人放行切判范围落字（09:49 令开始撤退，切判时点/范围待指挥官回信确认）
- sellable 仍 0、首收价格/法律闸与切判分开，不捆绑

## 情景判定

- A 闸全过：单开关翻 membership，逐件回读，呈指挥官验收
- B 未归因>0：拒切，差异逐条归因清零再呈
- C 转调异常：fail-closed+开关翻回 current，不双写不硬撑
- D 放行未落字：只做影子+本地接线准备，生产判定不动

旁证：triad/REFERENCE 以交付时亲核为准。未切生产、未改本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0。
