# 双协议单框样机（S4 · liudi-dualproto-proto-s4-1227）

判定：本地样机建成、亲跑自测过；单框未入驾驶舱本体、未接总线、未部署、未收费 sellable=0、charging=false。只收尾不弹新卡，不自销账，待指挥官验收/排格唯一操作人照施工单八步入本体。

begin ack 2026-12-27 07:37:48、taken 07:37:49 北京时间，真延迟 70.32 秒，latency_unknown=false，开工行 07:37:50。仓 `~/workspace/sb434` fetch 后 HEAD=origin/main=`0d530b94` 脏 0，与派单仓头一致。旁证 triad all PASS，REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 实物

- 样机页 `wiki/dualproto-proto-20261227.html`：5,233B，sha256 `46693824d3536db4ed367ae20ef64b38b8a372bcf0b63fa5ab2c60ed465ca532`
- 识别纯函数 `wiki/scripts/dualproto_proto.mjs`：5,261B，sha256 `74a4e8b1697363d6a2b8d59da8116ca1882521b52e961d677771a01ee84652d7`

## 样机形态（照施工单八步的本地面）

- 单 Key 框恰 1 个（`type="password"` grep 命中 1），placeholder 框内提示「填 Claude / OpenAI 的 Key，系统自动识别」grep 命中 1，不出现两个 Key 框、不另开入口。
- 粘贴/输入即识别四态：recognized（Claude 原生 / OpenAI 兼容）/ unknown（认不出选模型类型，不猜）/ conflict（Key 与模型类型信号冲突，点名两边请确认）/ empty（不保存）。
- 保存门控：recognized 可存；unknown/conflict 须单选确认才可存；empty 不可存。协议未知 fail-closed，不自动换边。
- 整 Key 只留用户层：页面 dataset/回显/审计记录只带 7 字符前缀+protocol，整 Key 不进总线/日志/聊天；样机保存只回显前缀，不落盘、不发网络。
- 开关占位默认关：启用 checkbox `disabled` 未勾（grep 命中 1），保存≠启用；启用走会员开关验票，sellable=0。

## 亲跑自测真数

`node --check scripts/dualproto_proto.mjs` 过；`node scripts/dualproto_proto.mjs --selftest` exit 0：

```
selftest ok pass=24 fail=0 states=4 prefixLen=7 switch=off sellable=0
```

覆盖：Claude/OpenAI 识别、unknown 不猜+选型后可存、conflict 点名两边+确认后可存、empty 拒存、前缀恰 7 字符、审计序列化不含任一假 Key 全文（3 件全查）、开关默认 off、placeholder 原文。全部假 Key，未收真 Key。

## 边界

未改仓内本体（`public/index.html` 未动）、未接总线、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。入本体仍按施工单八步：总设置语言行后插入、用户层加密存储、gw 登记默认关、会员验票、适配器路由、审计撤销、截图验收，唯一操作人待指挥官排格。
