# 开关宽限态样机 (batch531)

承 batch509 七态开关 + 六弟 LIUDI070 逐项意见真缺口:欠费先限流降档
提醒再关,不一刀切。判定:**样机过**;未部署、未接生产总线、未接支付,
施工时点保留域。batch509 正本未改,本件子类插入 GRACE 态。

## 实物

- `switch_grace_state.py` — GraceSwitch(import batch509 真器官,scope/计点承 batch504)
- `test_switch_grace_state.py` — 16/16 过(本席实跑;batch509 回归 16/16、batch504 回归 16/16 不破)
- `sample-output.json` — demo 真跑(宽限内续费回 ON / 不续费到期自动关再恢复)

## 状态机增量

`ON/WARNED --payment_lapsed--> GRACE --grace_expired--> SUSPENDED`;
宽限内 `payment_restored`(须真付费+有资格)回 `ON`;违规
`suspend/freeze/ban` 不享宽限直达阶梯态;`user_close` 自关;
宽限内 `warn` 只记警告不改状态。`grace_days=0` 退回 batch509
欠费即关原行为,作回滚开关。

## 宽限期降档(单测守)

- 付费调用仍通,但单 scope 计点上限降档:高计点 scope 先挡
  (`grace_scope_downgraded`,拒绝不扣点);每日调用次数限流,次日重置。
- 自管面保留但不许新建 Key(`grace_no_new_keys`),吊销照常;
  不许升 scope/配额(`grace_no_upgrade_restore_first`)。
- 提醒三段账:入宽限/过半/最后一天,只记账 `sent=false`,不冒充已发。
- 欠费争议:用户开、平台关,暂停倒计时但降档不解除。
- 平台总开关关,宽限面同样切断;配额 80%/100% 量化预警面。
- 审计哈希链承 batch509,篡改可检;`bus_or_brain_access=false` 不变。

## 数值纪律(待裁,不定版)

宽限天数(样机占位 7 天)、每日限流(占位 20 次)、降档计点上限
(占位 5 点)、争议暂停口径,均为可配置占位
(`policy_status=prototype_placeholder_pending_ruling`),属 LIUDI070
请裁①宽限天数与降档幅度,团队拿数据定案报掌舵人后才定版。

## 待补

真支付事件接线(欠费/续费信号源)、提醒真发送通道、宽限数值定案、
开关面入母体管理 UI、脑内《数据炼金方式》登记待 embedding 恢复、
施工时点保留域。
