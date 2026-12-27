# 会员四面契约 · 下单/webhook/续费/退款补丁副本（2026-12-27）

线：S1 `liudi-member-contract-s1-1227`，不自销账，待主席验收。不改本体。
开关账：begin ack 2026-12-27 14:14:11、taken 14:14:12 北京时间，延迟 28.51 秒，
latency_unknown=false，ledger_start 14:14:14 两行齐；交付行未投不冒充。
仓头 `44fa6a92`。本地准备明标：未改本体、未部署、未真支付，真数未翻，
sellable=0、charging=false。

## 补丁副本实物

- 补丁 `scripts/member_contract.patch` 14,047B，
  sha256 `862d3a55e22faca3b6d6712be367029b4a032cb88483f8a853dc87c365b492ef`；
  本体 `git apply --check` 过，未套入。
- 新增契约核 `src/lib/member-contract-core.ts` 8,542B，
  sha256 `319534c5ec3c05dad90c0bfb1473fd74bb2385a468e991bc3f3c0323e064d70a`；
  新增单测 `test/unit/member-contract-core.test.ts` 4,753B。
- 副本 worktree 实测 vitest **12/12 exit 0**（/tmp 已满 100%，改走工作区
  临时目录跑通，/tmp 满是真卡点另线清理，本件未删件）；副本已移除，
  本体 `membership-routes-core.ts` 哈希前后一致未动。

## 四面契约（外部用户面，内部走总线直通不经会员）

| 面 | 契约 | fail-closed |
|---|---|---|
| 下单 order | 驾驶舱内购买、会员地址不暴露；金额目录唯一源配置驱动不写死；Hyperswitch router 器官只收金额/币种/档位元数据，卡 token_only 永不进驾驶舱/总线/D1；下单 granted=false 不开开关 | 未知档拒绝、价未定/异常价拒绝、sellable≠1 拒绝、charging=false 拒绝 |
| webhook | 验签→去重（事件 id 只落一次）→先落账再改状态、永不双写；付款成功按档激活、开关随档；金额与目录对不上拒绝激活 | 坏签名状态零动、重复事件 dedup、金额 mismatch 拒绝 |
| 续费 renew | CIT 存卡 + off-session MIT mandate 器官；金额照目录配置；卡 token_only | 无订阅/无 mandate/停售/未收费全拒绝 |
| 退款 refund | overdue 器官：进 grace 宽限（配置天数，默认口径 7 天）不立刻降级、不删数据；宽限过期开关随档收回 | 无订阅/重复事件拒绝 |

权益结论 `memberEntitlement` 是总线读的唯一结论面（总线只拉线验票不自判）；
matrix/call OFF_RESERVED 与军师 API NEVER_SOLD 含管理员硬关，管理员超集不破硬关。

## 缺口谁动

- 唯一操作人：套补丁入本体 → 四面接 membershipDeps 真源（目录唯一源/
  webhook 验签/账本落点）→ 沙箱测试 connector 全环影子对账 diff=0 →
  部署回读截图才销账。
- 主席：Hyperswitch 宿主路线呈掌舵人（容器宿主月成本钱保留域）。
- 指挥官：单队列验收本件；第 6 步回读仍欠。
- 掌舵人：宿主成本、首收、价格、法律闸。现阶段不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，
未删件。请主席整批推仓。
