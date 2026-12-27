# 用户仓生命周期样机（S4 · liudi-warehouse-lifecycle-s4-1227）

判定：本地样机建成并亲跑自测 26/26 过；不建真仓，`warehouse_created=false`、`facade_ready=false`、`price=null`、sellable=0，不自销账待指挥官验收。只收尾、未弹新卡。

## 定版口径（James 2026-12-23）
- 用户储存全部 Cloudflare：Artifacts 活仓一人一仓、R2 加密冷仓、D1 索引；不搞电报/GitHub 冷仓。
- 注册自动建免费仓，付费自动升级付费仓；真建仓等 James 点头，样机恒标 `warehouse_created=false`、`real_creation_requires_james_nod=true`。
- 删除按生命周期：不随意删、不因退费/到期立刻删（先降级）；主动删号/注销保留 30 天可恢复、到期再删腾免费空间。
- 配额灵活配置不写死：四档配额与保留天数全走 config 注入，改数值不改代码；会员系统灵活设置、价格数值不写死。
- 管理员不能看别人原始数据：admin 面只回元数据，`rawData=null`、`rawDataAccess=denied`。

## 样机实物
- 脚本 `wiki/scripts/warehouse_lifecycle.mjs` 10,112B，sha256 `39bd2176…17dba`；`node --check` 过。
- 状态机：`register→active(free)`（重复注册幂等）；`upgrade(tier)→active(付费档)`；`downgrade(expiry|refund)→active(free, 数据保留, 超配额只读不删)`；`requestDelete→pending_delete(30天)`（幂等、期间拒写）；`recover(30天内)→active`（超期拒）；`purge(满30天)→purged`（未满拒删、删前二次核对仍 pending_delete、删后审计元数据保留）；`sweepDue` 每日扫到期清单。
- 判定面恒定：`warehouse_created=false`、`facade_ready=false`、`accepted=false`、`purchasable=false`、`price=null`、sellable=0、charging=false，与仓内 `cockpit-warehouse-entry-core.ts` 入口核口径对版（该核 facade_ready/warehouse_created 严格 false、真建仓等 James 点头）。
- 自测亲跑 exit 0：`selftest ok pass=26 fail=0 warehouse_created=false facade_ready=false sellable=0`。覆盖注册免费/幂等/坏用户拒、升级/坏档拒/未知用户拒、退费降级保留数据、超配额只读不删、删号 pending/期间拒写/未满30天拒删/29天恢复/满30天恢复拒+扫到期+清理/审计保留、config 改配额（123/456）与保留天数（7天）逻辑不变、管理员无原始数据。
- 无参运行输出 demo 注册面 JSON，`storage=cloudflare:artifacts+r2+d1 (planned, not created)` 明标未建。

## 亲核真数
- begin ack 2026-12-27 07:58:43、taken 07:58:44 北京时间，真延迟 28.3 秒，latency_unknown=false，开工行 07:58:44。
- sb434 本地 HEAD=`0d530b94`（LIUDI076）、工作树脏 0；fetch 后 origin/main 已新到 `77a2e85c`（CMD434，2026-12-27 07:58 北京时间 dual-ledger refill），本单只记录不处理、不合并，交主席当轮取信。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（07:00 覆盖后主席重落版，08:00 窗再核）。

## 边界
只做本地样机，未建真仓、未碰 CF/D1/R2、未接总线/会员开关、未部署、未收费、未推仓、未发信、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。真建仓等 James 点头，入本体/接线唯一操作人待指挥官排格。
