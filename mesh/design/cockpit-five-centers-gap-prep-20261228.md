# 驾驶舱五中心缺口施工准备 2026-12-28 夜线 S1

图纸行：五中心齐（技能/数据/创作/任务/会员），开关式，会员决定外部用户能用什么
（mesh/design/cockpit-blueprint-20261227.md:21）。缺口登记 five-centers-absent
major open owner=liudi（cockpit-facade-gaps-core.ts:24），facade_ready=false。

## 亲核现状（本地 sb434，未部署口径）

核在位（纯逻辑，facade_ready 钉死 false）：
- cockpit-five-centers-core.ts 8,529B：FIVE_CENTER_IDS=membership/data/task/
  creation/skill，中文标签齐，badge 0–999、columns 1–5，严格校验。
- 分中心核：skill 12,474B / data 11,323B / creation 10,526B /
  task 10,995B / member 11,179B，五分中心核合计 56,497B。
- 门面六缺口登记 cockpit-facade-gaps-core.ts 8,428B，六缺口全 open，
  关闭须指挥官验收后改登记，不得自报关闭。

UI 面在位（public/index.html 亲核 6 命中）：
- 我的数据中心 :392 / 我的创作中心 :395 / 我的会员中心 :401 /
  我的技能中心 :425 / 任务中心 section :1798。五中心标题面齐。
- 缺：五中心统一导航/开关态渲染未见与 five-centers 核同源接线证据；
  app.js 等 js 面五中心词命中 0（抽核），标题在、判定接线欠。

## 缺口判定：待补（不过/待补）

核齐、标题齐，但「开关式会员决定」未闭环：
1. UI 未调 five-centers 核判定（locked/badge/columns 无同源渲染证据）。
2. 会员开关→中心 locked 的生产 can_use 回读欠（can_use 迁会员仓未完）。
3. 未部署、无截图证，facade_ready=false 正确不冒充。

## 施工顺序（唯一操作人六弟，指挥官验收）

1. UI 接核：五中心导航渲染改调 five-centers 核移植件（同双协议合一
   模式，判定点=1），locked 态灰显+具名原因，不写死档位。
2. 开关接线：locked 由会员结论驱动，总线只验票；RESERVED 永不开；
   sellable=0/price=null/purchasable=false 逐中心断言。
3. i18n：五中心标签入 12 语词条（照 keyPlaceholder 模式），
   mixed-language 缺口同轮收窄。
4. 测试：核判定 5 中心×4 档 locked 矩阵 + UI 渲染 node 实跑；
   verify 不退。
5. 部署重拍：等窗口，1440x900+移动截图，五中心可见可点；
   截图作证据呈指挥官，验收后才改 facade-gaps 登记。

## 验收数

- 判定点 grep=1；五中心标题 5/5；locked 矩阵 20/20；
  sellable 回显 0；facade_ready 仍 false 直至指挥官验收销缺口。

卡点：can_use 迁会员仓/生产回读、部署窗口、指挥官验收。
真数不变 sellable=0、charging=false、三锁 0/19。不自销账。
