# 任务中心本地样机（S5 · liudi-taskcenter-proto-s5-1227 · 2026-12-27 北京时间）

判定：本地样机建成并亲跑过——门牌+容器+五态任务列表+纯逻辑自测 24/24；档位口径 tier_mode=pending 双报不自裁，未改仓内本体、未部署、未收费 sellable=0、price=null。不自销账，待指挥官验收。

## 接单
- begin ack 2026-12-27 07:41:02、taken 07:41:04 北京时间，真延迟 72.38 秒，latency_unknown=false，开工行 07:41:05。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`0d530b94` 脏 0；`entitlement.js:56` task_center advanced/minTier=medium/minTierStatus=draft 亲核在位，与五中心骨架 free 默认开冲突仍在。

## 实物
- 纯逻辑 `wiki/scripts/taskcenter_proto.mjs` 7,339B，sha256 `a33101cb…dd98`，`node --check` 过。
- 样机页 `wiki/taskcenter-proto-20261227.html` 2,496B，sha256 `b36cd651…832d`：门牌 `cockpit-membership-task-center-head` 恰 1、容器 `cockpit-membership-task-center` 恰 1、msg 行在位、导航锚点指门牌（照施工单第 2 步同形，本地样机面）。
- 五态：待办 todo / 在制 doing / 待验收 review / 已完成 done / 卡点 blocked，样机页五标签齐。

## 逻辑面（照施工单五步映射）
1. 裁口径：未裁——`tierReport("pending")` 双报 skeleton free 默认开 vs entitlement advanced/medium/draft，locked=null 不自裁；free/advanced 两案判定已备，裁定落字后切 tier_mode 即可。
2. 门牌三行：样机页同形落位（head+容器+msg+导航锚点），本体插入待指挥官点名唯一操作人。
3. 前端 JS 形态：纯逻辑含响应校验 fail-closed（price 非 null、counts 与五桶长度对不上、locked 带标题整单拒绝），照施工单第 3 步；未接 `/cockpit/api/call`、未迁 column。
4. 语音落点：`voiceIntent` task_center 意图（任务中心/我的任务/新建任务）落新门牌锚点，非任务意图返回 null 不误落。
5. 验收回读：本单自测+字节/sha 真数；本体 id 唯一/守卫/CI 原文数待本体施工后报指挥官。

## 自测真数
- `node scripts/taskcenter_proto.mjs` exit 0：`selftest ok 24 states=5 tier_mode=pending sellable=0`。
- 覆盖：增（默认待办/指定卡点/空标题拒/坏状态拒）、改标题、删（重复删拒）、状态流转（待办→在制→待验收→已完成、已完成重开、卡点→在制、非法流转拒）、五态计数、语音意图三态、档位双报与两案闸、响应校验四态（好单过/price 非 null 拒/计数对不上拒/locked 带标题拒）。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。

## 边界
只做本地样机，未改驾驶舱本体、未新建仓内 JS、未部署、未接总线/后端、未推仓、未发信、未碰 D1、未删件、未收费、未弹新卡；delivered=0、chainClosed=0、sellable=0、price=null，embedding 仍 DEGRADED。不自销账，待指挥官验收。
