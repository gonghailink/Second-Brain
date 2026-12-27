# 驾驶舱 mock 闭环样机（S1 · liudi-cockpit-mock-loop-s1-1227）

判定：本地样机建成、亲跑自测过；未入驾驶舱本体、未接总线、未部署、未收费 sellable=0、charging=false。只收尾不弹新卡，不自销账，待指挥官验收（撤离第4步驾驶舱 mock 闭环的本地面）。

begin ack 2026-12-27 07:49:28、taken 07:49:28 北京时间，真延迟 55.55 秒，latency_unknown=false，开工行 07:49:29。仓 `~/workspace/sb434` fetch 后 HEAD=origin/main=`0d530b94` 脏 0，与派单仓头一致。旁证 triad all PASS，REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 实物

- 样机页 `wiki/cockpit-mock-loop-20261227.html`：4,812B，sha256 `74795f757762e39bba40778ec72e72b5ce6499adf7cf242ec5eafda2fe4e1eb1`
- 纯逻辑 `wiki/scripts/cockpit_mock_loop.mjs`：7,684B，sha256 `eace799486bef96f27407a0eaaa04e04f29a8d445a57cd3a52468053df72752d`

## 样机形态（四系统口径）

- 驾驶舱内选档：四档（免费/入门/中级/高级）由配置 `CONFIG.tiers` 渲染，目录价 cents 0/1500/3500/7000 只在配置里、页面标记不写死；改配置数值即改价（自测换价 3900 验证选档读新价、旧金额事件拒）。
- 闭环：选档 → 付前总线读判定拒（switch_closed，fail-closed）→ mock 付款事件先落账 → 会员等级派生 → 开关在会员系统内自动开 → 总线读判定放行（bus_role=wiring_only、judge=membership_system，总线不持有判定）。
- 重复事件幂等：同 event_id 第二次返回 idempotent=true，账本不增、等级不变。
- 真付款事件拒：type=real_payment / checkout 一律拒（real_payment_rejected），sellable=0、charging=false；金额与目录不符拒、未知档/未知事件类型拒，拒绝后等级与账本不变。
- 免费档过：无需付款事件，基础开关（data_headline/single_chat）开，付费开关关。
- 会员地址不暴露：样机页 `href=` 命中 0、`https?://|membership|checkout` 命中 0，无任何外部链接，购买面只有驾驶舱内选档+mock 按钮。

## 亲跑自测真数

`node --check scripts/cockpit_mock_loop.mjs` 过；`node scripts/cockpit_mock_loop.mjs --selftest` exit 0：

```
selftest ok pass=20 fail=0 tiers=4 sellable=0 charging=false
```

覆盖：选档读配置价、选档面 cockpit_only、未知档拒、付前拒、总线 wiring_only、真付款/checkout 拒、sellable=0/charging=false、金额不符拒、拒绝后状态不变、mock 后等级派生+开关自动开+总线放行、高级开关仍关、重复事件幂等、免费档过+付费开关关、换配置价不写死。

## 边界

未改仓内本体（`public/index.html` 未动）、未接总线、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。生产闭环仍等撤离第6步指挥官回读+唯一操作人口径，首收/价格归 James 裁、法律闸先行。
