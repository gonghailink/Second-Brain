# 热力四灯台账样机（S4 · liudi-hotlights-ledger-s4-1227）

判定：本地样机建成并亲跑过——四灯（付费/退费/续费失败/停售）只读订阅台账事件，沙箱 14 事件回放、去重、退款 7 天宽限、灯态派生全通；sellable=0 时付费灯不亮。未接生产台账、未部署、未收费 sellable=0、charging=false，不自销账，待指挥官验收。

接单：ack 2026-12-27 07:53:20、taken 07:53:21 北京时间，真延迟 86.99 秒，latency_unknown=false，开工行 07:53:22。仓头亲核 sb434 fetch 后 HEAD=origin/main=`0d530b94`、工作树脏 0，与派单仓头一致。

## 实物

- 脚本 `wiki/scripts/hotlights_ledger.mjs` 12,512B，sha256 `29d4250f…8fd41`；`node --check` 过，`--selftest` exit 0：`selftest ok pass=28 fail=0 lights=4 sandbox_events=14 grace_days=7 sellable=0 charging=false`。
- 无参运行输出沙箱回放后四灯快照 JSON（真数见下）。

## 口径与实现

- 四灯派生（只读快照，带 count+reason+drill event_ids 钻取）：
  - 付费灯：sellable≤0 或 charging=false 时 `grey/sellable_zero` 不亮，事件只落账不冒充已收费；sellable>0 且 charging 且有付款才 `on`，无付款 `off`。
  - 退费灯：退款（全额/部分）`warn/refund_grace`；拒付 `alert/chargeback_manual`（钱与处罚终裁人工）。
  - 续费失败灯：宽限内 `warn/renewal_grace`；宽限期满 `alert/grace_expired_downgrade`。
  - 停售灯：停售开关开或见 `sales_stopped_reject` 即 `alert`。
- 台账：事件先落账、event_id 去重（重放 duplicate=true 不重复开通/记账）；验签失败隔离不入账不点灯；未知类型/缺字段 fail-closed 拒绝不静默；乱序（退款先于成功）进 pending 待对账，付款补到后清 pending；沙箱行单独计数不混生产口径。
- 宽限：退款全额/取消/续费失败设 graceUntil=事件时+7 天，期内权益保留，期满降免费档；部分退款不擅自降档；拒付冻结；试用结束无付款降免费。
- 只读订阅：`subscribe(fn)` 落账后推快照深拷贝，订阅方改副本不动台账；退订后不再推送。改状态仍只走 membership_admin 同神经，本样机不写生产状态。

## 沙箱 14 事件回放真数

承 pay_webhook.py 14 事件清单（假用户假时间，全部 sandbox:true；第 2 件重放改写为与第 1 件同 event_id 验去重）：

- 14 件全 ingest ok；去重 1、验签隔离 1，落账 12 行（sandboxRows=12）。
- 付费灯 grey/sellable_zero count=1（去重后不双计）；退费灯 alert count=3（全额+部分+拒付）；续费失败灯 warn count=1；停售灯 alert count=1、salesStopped=true。
- 宽限内用户 3（退款/取消/续费失败），pending 待对账 1，隔离 1。
- 自测 28 项覆盖：回放/去重/隔离/四灯态/sellable 三态（0 灰、开卖未收费灰、开卖收费亮）/退款与续费 7 天宽限期内外/拒付冻结/部分退款不降档/试用降免费/乱序清 pending/未知与缺字段拒/订阅通知 13 次/快照只读/退订。

## 边界

只做本地样机，未接生产台账（membership_payment_events 在 gw 生产面，本席未亲读）、未建驾驶舱灯面 UI、未接支付通道、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。接线序排驾驶舱支付骨架后，热插拔（Queues/DO 实时推送）最后，首笔真收费掌舵人裁、法律门先行。旁证 triad all PASS，REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。
