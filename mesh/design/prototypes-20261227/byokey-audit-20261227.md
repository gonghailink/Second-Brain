# BYO-Key 前缀审计（S4 · liudi-byokey-audit-s4-1227）

判定：本地审计/撤销面建成、亲跑自测过；未收真 Key、未接总线、未部署、未收费 sellable=0、charging=false。只收尾不弹新卡，不自销账，待指挥官验收。

begin ack 2026-12-27 07:43:56、taken 07:43:57 北京时间，真延迟 56.67 秒，latency_unknown=false，开工行 07:43:58。仓 `~/workspace/sb434` fetch 后 HEAD=origin/main=`0d530b94` 脏 0，与派单仓头一致。旁证 triad all PASS，REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 实物

- 审计脚本 `wiki/scripts/byokey_audit.mjs`：6,478B，sha256 `e896bb586ab496dc916d39f41f5d7d960037c034e2c0aaffdaf8596f48842d2f`

## 形态

- 总线只见 7 字符前缀+protocol：`busView` 恰三字段 id/prefix/protocol，前缀恰 7 字符，整 Key 只留用户层（样机内存 Map，不落盘不发网络）。
- 默认关 fail-closed：注册默认 switchOn=false，开关关调用拒（reason=switch_off）；保存≠启用。
- 撤销即失效：revoke 后调用拒（reason=revoked，即使撤销前开关开），且整 Key 从用户层删除。
- 过期拒：now>=expiresAt 调用拒（reason=expired），到期前正常放行。
- 判定顺序 fail-closed：unknown→revoked→expired→switch_off，未知 id 拒、短 Key/坏协议/重复 id 注册拒。
- 审计日志序列化绝不含整 Key：每条审计落账前硬 scrub，整 Key 出现在序列化串即抛错拒写；审计只带 seq/event/id/prefix/protocol/allowed/reason。

## 亲跑自测真数

`node --check scripts/byokey_audit.mjs` 过；`node scripts/byokey_audit.mjs --selftest` exit 0：

```
selftest ok pass=23 fail=0 prefixLen=7 switchDefault=off sellable=0
```

覆盖：注册/busView 前缀恰7且无整Key/三字段、默认关拒、开开关放行、再关拒、撤销即失效+整Key删除、过期前/到期/过期后、未知id拒、短Key/坏协议/重复id拒、撤销未知拒、审计不含两件假 Key 全文且带前缀。全部假 Key，未收真 Key。

## 边界

未改仓内本体、未接总线、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。入本体仍按双协议施工单八步（用户层加密存储、gw 登记默认关、会员验票、审计撤销面），唯一操作人待指挥官排格。
