# KillBill 拉仓核查 · 会员改造对应（2026-12-27）

- 线：S2 `liudi-killbill-pull-s2-1227`，不自销账，待主席验收。
- 开关账：begin ack 2026-12-27 14:07:32、taken 14:07:33、ledger_start 14:07:34 北京时间，延迟 29.71 秒，latency_unknown=false，两行齐；交付行未投不冒充。
- 拉仓：`killbill/killbill` 浅克隆（depth 1）到 `/tmp/killbill-pull`，39M，HEAD `ff0dfcf7d5406ae31ab88e87e5754ed940f36e36`（2026-12-16，maven-release prepare next iteration），版本 `0.25.9-SNAPSHOT`（pom.xml）。
- 安全边界：克隆内容触发执行风险检查后，只用纯文本查看 LICENSE/README/pom.xml/目录，未运行/构建/测试/安装其任何代码，未部署，未改本体，未碰生产/D1/凭证，未删件。真数未翻，sellable=0、charging=false。

## 许可判定：过（商用改造可用，保留声明）

- LICENSE 原文：Apache License 2.0。README 明说 “free to use and completely open-source under the Apache License 2.0”。
- 可商用、可改造、可分发衍生作品；条件：附许可副本、改动文件带显著改动声明、保留版权/专利/商标/归属声明、NOTICE（如有）保留。
- 商标不授权：不能拿 Kill Bill 名字/商标当自家产品名，对外只作来源说明。
- 无担保 AS IS；企业版 Aviate 是另一套商业许可+支持，不在本仓内，不碰不买（钱保留域）。
- 结论：许可不挡会员改造；挡的是体量与运维（见下）。

## 器官对应会员改造

| KillBill 模块 | 原器官 | 对应会员系统 | 改造动作 |
|---|---|---|---|
| account | 账户 | 会员用户（一人一行） | 对齐 user_id，语言/仓偏好挂会员侧 |
| catalog | 目录/定价 | 四档套餐目录唯一源 | 价格数值灵活配置不写死，目录端点唯一源 |
| subscription | 订阅生命周期 | 套餐订阅（月/三月/半年/年） | 付哪档开哪档，升降级/取消/续费状态机 |
| entitlement | 权益 | 权限开关集成会员 | 付款成功→等级→自动开开关；matrix/call OFF_RESERVED、军师 API NEVER_SOLD 硬关 |
| payment | 支付/网关插件 | 支付面（同一系统） | 网关走插件不 fork 核心；真支付/首收法律闸+掌舵人裁 |
| invoice | 发票/账单 | 账单/收据 | 驾驶舱内看账，会员地址不暴露 |
| usage | 用量计量 | 数据/API 额度计量 | 按档额度，超额降级不乱扣 |
| overdue | 催收/逾期 | 宽限期（退款/欠费 7 天） | 到期降级不立刻删数据，照用户仓生命周期 |
| junction | 阻断/拦截 | 冻结/停售闸 | sellable=0、charging=false fail-closed |
| tenant | 多租户 | 内部/外部隔离 | 内部可信默认放行，外部会员开关 |
| currency | 币种 | 多币种目录价 | 价格配置驱动 |
| jaxrs/api | REST API | 会员判定接口 | 总线只拉线读结论验票，不自判 |
| beatrix/util/profiles | 装配/工具/部署档 | 部署装配 | 整仓 Java/Maven 多模块，运维面大 |

## 适合度判定：器官全对，整仓直装不合适（本地准备明标）

- 对：目录+订阅+权益+支付+发票+用量+逾期，正是“支付改造成会员、开关集成会员”的完整器官集，README 明说高度模块化、可禁用不需要的功能、插件接网关不 fork 核心。
- 重：Java/Maven 16 模块整仓，独立服务运维（构建、数据库、升级、安全补丁）与现 CF/TS 栈不同构；整装等于在四系统（大脑/总线/会员/驾驶舱）里把会员做成重型独立服务，须主席/掌舵人裁定运维成本，不自作主张部署。
- 推荐打法（待裁）：抽器官不整包——照 catalog/subscription/entitlement/overdue 的状态机与目录模型融进现会员系统（已建目录端点/任务路由/影子对账），支付网关后接插件式；或整仓作会员系统本体独立部署、驾驶舱内购买、总线拉线验票、地址不暴露。二选一须裁，不先施工不定版。
- 缺口谁动：主席裁抽器官 vs 整仓；裁后唯一操作人施工→影子对账→部署回读才销账；真支付/首收法律闸+掌舵人裁；指挥官第 6 步回读仍欠。掌舵人只管钱与方向。
