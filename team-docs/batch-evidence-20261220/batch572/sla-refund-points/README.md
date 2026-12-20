# SLA 退点 (batch572)

判定: **样机过**, 测试 **15/15 过** (本席实跑; batch504 回归 16/16、
batch543 回归 18/18 不破), 凭证扫描 0.

## 承哪条定版
图纸 batch503 缺口7: 数据错误/过期赔付 = **退计点不退现金**
(调用扣点全额回补 + 该 scope 当日免费重查); 系统性错误 (同源
同日大面积) 平台公告 + 当月配额补偿; 现金只走退款流程人工批.
新鲜度 SLA 以注册表逐源 `freshness_sla.sla_days` 为准, 75% 预警,
超 SLA 标陈/过期. 缺口9: 计量聚合, 禁止逐调用写 D1.

## 机制 (单测守)
- 注册表 v5 一手读 SLA: **83 源全有 sla_days** (2/10/12/45/90/120/
  180/400 日分布); usda=10 日. tier: fresh / warn(>=75%) / expired
  (>SLA); SLA 缺失 fail-closed 标 unknown.
- 扣点承 batch504 SCOPES 真计点 (grain2/compliance5/aggregate10),
  预留 scope points=None 不扣不卖; 重复 request_id 拒绝.
- 退点裁定: 平台责任 (数据错确认/过期冒充新鲜/5xx/超时) 全额回补,
  上限=已扣点永不超退; `freshness_expired` 机器核注册表 SLA,
  未真过期拒、当时已明标过期拒、明标陈旧仍可答不退.
- 非平台责任 (client_error/许可闸/配额/未授权) 本就不扣点不退;
  未知 reason fail-closed; 无扣点记录不退 (防虚假索赔).
- **现金永不走本引擎**: cash=True 一律
  `cash_refund_human_approval_only`.
- 幂等: 同 request_id 重复索赔回原单, 不双退.
- 当日免费重查 token: 同 user 同 scope 同日, 一次性, 跨日/跨人/
  跨 scope 全拒.
- 系统性: 同源同日受影响达阈值 -> 批量全额退点 + 受影响用户清单
  + 配额补偿 + `announcement_required=true`.
- 计量聚合 user x scope x day x hour, `d1_writes_per_call=0`;
  审计哈希链篡改可检.

## 占位待定案 (不冒充定版)
索赔窗 30 日 / 系统性阈值 10 请求 / 配额补偿 10% 均为
`prototype_placeholder_pending_ruling`, 团队拿数据定案报掌舵人.

## 待补
接 batch543 代理真调用链 (现独立账)、开关 used_points 回补接线、
代理商下游退点归池主口径、公告面与状态页、脑内炼金登记待
embedding. 未部署未接支付未定金额.
