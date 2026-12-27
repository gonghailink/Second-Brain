# 会员改造定版 · KillBill器官+Hyperswitch收钱+自有会员层（2026-12-27）

线：S1 `liudi-member-transform-s1-1227`，不自销账，待主席验收。
开关账：begin ack 2026-12-27 14:12:57、taken 14:12:58 北京时间，延迟 24.32 秒，latency_unknown=false，ledger_start 14:12:59 两行齐；交付行未投不冒充。
仓头 `82ea2060`。本地准备明标：未改本体、未部署、未真支付，真数未翻，sellable=0、charging=false。

## 定版形态（怎样完美怎样来）

四系统不变（大脑/总线/会员/驾驶舱），不另起第五系统。支付与会员同一系统，
套餐权限开关集成会员，用户只在驾驶舱内购买、会员地址不暴露，总线只拉线验票。
**内部使用走 gw 总线直通不经会员**（管理方便、攻击面小：内部面不对外部开，
会员面只对外部用户验票）；外部用户经总线读会员结论。

| 层 | 来源 | 器官 | 改造动作 |
|---|---|---|---|
| 会员骨架 | KillBill（Apache 2.0，抽器官不整仓） | catalog/subscription/entitlement/overdue/invoice/usage/junction | 目录唯一源配置驱动价格不写死；订阅状态机月/三月/半年/年；付款→等级→自动开开关；退款/欠费 7 天宽限降级不删数据；停售冻结 fail-closed |
| 收钱器官 | Hyperswitch（Apache 2.0，内嵌不 fork 改名） | router/connectors/mandate/scheduler/vault | 下单只传金额/币种/档位元数据；卡只存 token 永不进驾驶舱/总线/D1；续费 CIT 存卡 + off-session MIT；webhook 验签+去重+先落账 |
| 自有会员层 | 现本体骨架 | 目录端点/judge_source/影子对账/任务路由 | judge_source 单开关切 membership、永不双写；影子对账 diff/unattributed；matrix/call OFF_RESERVED、军师 API NEVER_SOLD 含管理员硬关 |

不整包 Lago（AGPL 传染风险，只学器官概念）；不整仓 KillBill（Java 重型与 CF/TS 不同构）；
不整仓 Hyperswitch 改名（缺会员层、Rust 重型栈）。三者只取器官融进自有会员层，
避免三套订阅状态机打架。许可义务：保留 LICENSE/NOTICE、改动声明、不冒用商标。

## 施工一批实测

`scripts/member_transform_code.py --selftest` 亲跑 **14/14 exit 0**：
下单契约（金额配置驱动、卡 token_only、sellable=0/charging=false）、未知档拒绝、
webhook 验签+去重+先落账只一次、付款开开关按档、OFF_RESERVED/NEVER_SOLD 含管理员全关、
总线验票 wiring_only、内部总线直通、退款进 grace_7d、改价判定不变。

## 缺口谁动

- 唯一操作人：会员层四面接口契约（下单/webhook/续费/退款）入本体 → 沙箱测试 connector 全环影子对账 diff=0 → 部署回读截图才销账。
- 主席：Hyperswitch 部署宿主路线呈掌舵人（Postgres+Redis+router 容器宿主，CF 跑不了，月成本钱保留域）。
- 指挥官：单队列验收本件；第 6 步回读仍欠。
- 掌舵人：宿主成本、首收、价格、法律闸。现阶段不用动手。

边界：只本地原型+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
