# 法律十二闸追踪表（2026-12-27 S2）

代码 `liudi-legal-track-s2-1227`。判定：十二闸追踪表建成，证据现为 0、未送审；**内部自检≠法律审核，首收只认掌舵人裁**；sellable=0、charging=false。不自销账，待指挥官验收、逐件排送审序。

## 亲核锚点
- 仓头 sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 二敲+第八批），与派单一致；triad all PASS；REFERENCE 24,699B 子弹头 grep=1。
- 样机亲跑：`legal_gates_proto.mjs --selftest` 12/12 exit 0；骨架 `legal_gate.py --selftest` pass=6 gates=12 sellable_default=0。口径承 `legal-gate-20261226.md` / `legal-gates-proto-20261227.md`。
- 现状真数：`evaluate([])` passedCount=0、missing 全十二门；本体 legal_gate/checkout grep 0（承夜核），未送审、未上线。

## 追踪表（状态全 pending·未送审）

| # | 闸 | owner | 过门证据（缺一不过） | 备料要点 | 状态 |
|---|---|---|---|---|---|
| 1 | terms 服务条款 | legal | legal_review 意见+ref | 四系统口径、会员开关、退款/宽限7天 | pending |
| 2 | privacy 隐私 | legal | legal_review 意见+ref | 用户仓 CF、军师用数口径、原文不外露 | pending |
| 3 | payment 支付 | legal | legal_review 意见+ref | 支付=会员同一系统、驾驶舱内购、不露地址 | pending |
| 4 | data_license 数据许可 | legal | legal_review 意见+ref | 许可13组/批五、share-alike 开放衍生面 | pending |
| 5 | agency_split 代理分成 | legal | legal_review 意见+ref | 平台60–70%、商品佣金10%、广告0分开 | pending |
| 6 | user_data_strategist 军师用数 | legal | legal_review 意见+ref | 全量不脱敏口径、授权开关未定版明标 | pending |
| 7 | deletion 删除 | legal | legal_review 意见+ref | 注销30天可恢复、到期删除、降级不即删 | pending |
| 8 | content_ads 内容广告 | legal | legal_review 意见+ref | 店铺/广告会员开通、内容存用户仓 | pending |
| 9 | ai_disclosure AI披露 | legal | legal_review 意见+ref | 多AI群/军师/客服分诊不终裁钱与处罚 | pending |
| 10 | security 安全 | security_gate | 安全复核意见+ref | OAuth mcp:read白名单五、凭证纪律 | pending |
| 11 | jurisdiction 辖区 | legal | legal_review 意见+ref | 发达国家用户、开发者产品市场 | pending |
| 12 | first_charge 首收 | james_money_gate | james_ruling 且 by=james | 价格目录0/15/35/70灵活、首收时点 | pending·保留域 |

## 硬规则（样机亲跑覆盖）
- **自检≠审核**：`internal_self_check` 只记进度，十二门全自查 passedCount 仍 0；只有带 ref 的 `legal_review` 算过门，security 闸认安全复核。
- **首收掌舵人裁**：`first_charge` 法律意见顶不了、他人代裁拒；掌舵人裁定也不能顶其它门的法律审核。
- **缺一锁 0**：任一门缺证据 canLaunch=false、sellable 锁 0；十二门全过样机 sellable 仍恒 0，真开卖另须掌舵人裁价。
- 未知门/未知证据/缺 ref 整单 fail-closed 点名。

## 送审序（指挥官排格，本单不送审）
逐件备材料（图纸口径对版）→ 法律专业审核出意见带 ref → 指挥官复核对图纸 → 掌舵人裁价格与首收 → checkout 才许开。送审本身涉对外承诺与费用，属保留域，须掌舵人放行后才启动；本表只追踪不启动。

## 边界
只落追踪表+亲跑样机自测，未送审、未改本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
