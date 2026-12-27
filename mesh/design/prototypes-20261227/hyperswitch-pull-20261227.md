# Hyperswitch 拉仓核查 · 会员改造对应（2026-12-27）

线：S3 `liudi-hyperswitch-pull-s3-1227`。不部署、不收费、不自销账，待主席验收。sellable=0、charging=false，真数未翻。

## 拉仓实物

- 源：`juspay/hyperswitch`，浅克隆（depth 1、blobless sparse，仅根目录检出）落 `~/workspace/repos/hyperswitch-pull`，约 3.8M。
- HEAD：`226fede974a5889afc79552e0f3d8dc2f6b4aef9`，2026-12-26，`fix(router): validate the return_url scheme in requests (#15880)`。
- 首次拉 `/tmp` 失败：tmpfs 512M 已 100% 满（AppImage 解包等占位），改落 workspace 成功。/tmp 满是真卡点，另线清理，本件未删任何件。
- 安全注：克隆内容触发执行风险检查，本件只读文本（LICENSE/NOTICE/Cargo.toml/README/docker-compose.yml），未构建、未运行、未装依赖、未在仓内跑 git。crates/ 源码未检出，器官清单据根文件 + 官方文档/公开索引，逐 crate 亲核待补。

## 许可判定：过闸（Apache-2.0）

- `LICENSE` 全文 Apache License 2.0；`Cargo.toml` workspace `package.license = "Apache-2.0"`；`NOTICE`：Copyright Juspay Technologies Private Limited。
- 可商用、可改、可闭源分发；义务：保留 LICENSE 与 NOTICE、改动文件标明变更、不使用 Juspay/Hyperswitch 商标背书、专利授权随附。
- 结论：拉下来对应改造成会员系统，许可无障碍；改造件保留 NOTICE 署名即可，不构成 sellable 依据，首收仍掌舵人裁 + 法律闸。

## 它是什么器官（亲核根文件）

- Rust workspace（edition 2021、rust 1.94.1、`unsafe_code = forbid`），members = `crates/*`。
- README 定性：可组合开源支付基础设施，模块独立挑用——Cost Observability、Revenue Recovery、Vault（PCI 卡库）、Intelligent Routing（120+ PSP）、Reconciliation、Alternate Payment Methods。
- docker-compose 亲核运行面：Postgres + Redis + migration_runner + superposition（配置）+ hyperswitch-server（router:8080）+ producer/consumer（scheduler）+ drainer + web SDK（9050）+ control-center（9000）+ 监控/OLAP 可选档。**是容器/VM 重型栈，不是 Cloudflare Workers/D1 能跑的形态。**
- 公开索引器官（待逐 crate 亲核）：router（支付 API 主服务）、scheduler（producer/consumer 定时重试）、drainer（Redis 流落 Postgres）、hyperswitch_connectors（PSP 连接器）、euclid（路由 DSL）、payment_methods/cards（卡与掩码）、subscriptions、analytics/events、api_models/diesel_models/domain_models。
- 官方文档亲核：支持一次性支付、存卡、循环扣款——`setup_future_usage=off_session` 存卡建 mandate（CIT），后续 off-session MIT 扣款；payment_intent/payment_attempt 分离、重试与状态机齐。**但它没有套餐目录、档位、权益开关、发票计费周期这层——那是会员系统自己的器官，它只是收钱的器官。**

## 对应会员改造（四系统口径）

定版不变：四系统（大脑/总线/会员/驾驶舱），支付与会员同一系统，套餐权限开关在会员，总线只拉线验票，驾驶舱内购买、会员地址不暴露，价格数值不写死。

| 会员面 | Hyperswitch 对应 | 改造动作 |
|---|---|---|
| 套餐目录四档（唯一源配置） | 无对应 | 会员自有，不进 Hyperswitch；下单时把金额/币种/档位 id 作为 payment 元数据传入 |
| 下单收款 | router `POST /payments` + connectors 路由多 PSP | 会员系统内嵌为支付器官，驾驶舱同源调会员接口，会员再调 router，用户不见其地址 |
| 循环续费 | mandate CIT + off-session MIT、scheduler 重试、revenue recovery | 续费周期/宽限（退款 7 天等）会员自有状态机，到期调 MIT 扣款，失败重试策略借 scheduler |
| 付款成功开开关 | webhook / payment succeeded 状态 | 会员收 webhook（验签+去重+先落账）→ 等级 → 自动开开关；总线读会员结论验票，不双写 |
| 退款/取消 | refunds、disputes、mandate revoke | 会员状态机驱动，开关回收走既有宽限口径 |
| 卡数据 | Vault/Locker PCI 库、payment_method_id token | 卡号永不进驾驶舱/总线/D1，只存 token id；PCI 范围压到 Hyperswitch 侧 |
| 对账 | reconciliation、analytics、events | 会员账本与支付流水对账面，差异清单验收 |
| 管理面 | control-center | 内部专用，不对用户暴露；与驾驶舱管理员面二选一收敛，不双开 |

## 怎样最合适（建议）

1. **不整仓 fork 改名当会员系统**：它缺会员层（目录/档位/开关/周期），整仓改等于在 Rust 重型栈里重写会员，且与现会员骨架（目录唯一源、judge_source、影子对账）重复。正确形态：**Hyperswitch 作会员系统内的支付器官**，会员层保持自有，会员系统 = 自有会员层 + Hyperswitch 支付器官，仍是一个系统、一个地址不暴露。
2. **部署形态先裁**：需 Postgres+Redis+router+scheduler 容器宿主（VM/容器平台），CF 免费栈跑不了；宿主选型与月成本是钱保留域，报掌舵人裁，未裁前不部署（本件已守）。
3. **先影子后真钱**：本地/沙箱 connector（测试 PSP）跑通下单→webhook→开开关→续费 MIT→退款回收全环，影子对账 diff=0，再谈生产切判与首收（法律闸 + 掌舵人）。
4. **只挑需要的模块**：router + scheduler + 一个 connector 起步，vault 用其 token 面；routing/reconciliation/analytics 后加，不全家桶上线。
5. 与 Lago/Kill Bill 类计费系统分工：Hyperswitch 管「钱怎么收进来」，计费/会员层管「买了什么、开什么」；三者只选一层当会员骨架，避免三套订阅状态机打架（另线对比中）。

## 缺口谁动

- 主席：裁部署宿主路线呈掌舵人（钱）；定会员层与 Hyperswitch 接口契约（下单/webhook/续费/退款四面）。
- 唯一操作人：宿主裁后沙箱起栈 + 测试 connector 全环影子实测，回读才销账。
- 指挥官：单队列验收本件 + 逐 crate 亲核补证（本件 sparse 未检出 crates，明标待补）。
- 掌舵人：宿主成本、首收、法律闸。现阶段不用动手。

边界：只拉仓 + 读文本 + 落件，未部署、未构建运行、未改本体、未推仓发信、未碰生产/D1/凭证、未删件。请主席整批推仓。
