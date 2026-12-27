# 会员系统开发施工包（2026-12-27，S2 liudi-member-dev-s2-1227）

判定：施工包备齐，本地样机自测 8/8；未部署、未收费 sellable=0、charging=false，待指挥官排格验收。

- 仓头亲核：sb434 fetch 后 origin/main=925703dd（batch9 prototypes pushed），与派单一致。
- 定版：四系统——大脑/总线/会员系统/驾驶舱；支付系统改造成会员系统，档位/支付/权限开关同在会员系统，总线只拉线验票，用户只在驾驶舱内购买，会员地址不外露。
- 目录唯一源：四档 free/entry/medium/advanced，目录价 0/1500/3500/7000 cents（$0/$15/$35/$70），数值灵活配置不写死，UI 读目录不硬编码；首收价格掌舵人裁。
- 权限开关：会员系统判定 allowed/reason/tier/switch，总线读结论 fail-closed；call OFF_RESERVED 全关含管理员，军师 API 永不售卖硬拒。
- 购买面：唯一驾驶舱，mock 事件先落账再改状态、去重幂等、退款 7 天宽限；真支付事件拒绝，sellable 锁 0，法律闸+掌舵人首收裁定前不开。
- 样机：scripts/member_dev_proto.py 1,785B sha256 b1796ce0…41ad，`--selftest` 8/8 exit 0（档位判定/保留关/永不售/驾驶舱唯一/真支付拒/sellable 锁）。
- 施工序：目录唯一源→判定接口影子对账→总线拉线转调→驾驶舱选档 mock 闭环→撤单独购买页回读→指挥官验收；生产切判保留域，掌舵人放行范围指挥官回信落字后动。
