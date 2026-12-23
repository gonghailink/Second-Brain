# 计量聚合 (batch569)

判定: **样机过** (测试 23/23 本席实跑; batch504 回归 16/16、
batch533 回归 15/15、batch543 回归 18/18 不破), 凭证扫描 0.

## 是什么
数据售卖部 M15 计量 / M16 结算的聚合层: 母体数据代理 (batch543)
每次调用计点, 本件把调用事件聚合成账. import 真器官不重写:
batch504 契约 SCOPES 点数表 + batch533 SharePolicy/split_cents
(60-70% 双闸在 rate_for, split_cents 只是拆账数学, 预览先过闸).

## 机制 (单测守)
- 入账校验: 必填字段/渠道三门面/结果两态; scope 必须在契约表,
  预留 scope (点数 null) 拒入账不冒充; served 点数逐件对契约
  (grain/debt/trade 2, compliance 5, aggregate 10), 对不上拒;
  denied 必须零扣; 管理员超集必须零扣. 校验不过进 rejected
  带原因, 不静默吞.
- 幂等: request_id 去重, 重放跳过计数, 防双扣.
- 分桶: ts 必须带时区, 按 Asia/Shanghai 归日/月账期
  (UTC 17:30 = 上海次日 01:30 实测).
- 聚合: 总账 + 按用户/scope/渠道/代理商下游 (子 Key 汇总到
  agent_id) 四维, calls/served/denied/points; 拒绝按错误码单列.
- 配额预警: 月用量 80% warn_80 / 100% exhausted.
- 双账对账: 代理商计量点 vs 申报点, 申报少超容差 =
  underreport_suspect (承 v8 防绕账瞒报), 多报 overdeclared.
- 入账/拒绝/重复全进哈希链审计, 篡改可检. 事件只记 key_id 不记值.
- 金额 price=null; 分成预览借 batch533 双闸, 50%/80% 实测拒绝,
  65% 样例 100000 分拆平台 65000/代理商 35000.

## 实证 (demo 真跑 sample-output.json)
12 月总账 calls 5 / served 4 / denied 1 / points 11; 渠道
mother_direct 7 点, agent_website 4 点; agent-x 下游汇总 4 点,
申报 2 点判 underreport_suspect diff 2; vendor-a 用 7/8 点
ratio 0.875 warn_80; 重复跳过 1, 预留 scope 拒绝 1.

## 待补
代理真事件流接线 (现事件注入面)、账期封账/跨月冲正、发票面
(/v1/usage /v1/invoices 预留路由实现)、配额周期重置与开关
used_points 对账、金额档位团队定案、支付接线保留域、脑内
《数据炼金方式》登记待 embedding 恢复. 未部署未接生产总线.
