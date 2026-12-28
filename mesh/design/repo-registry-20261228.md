# 团队仓库登记册（2026-12-28，S5p 盘点）

判定：四系统不变（大脑/总线/会员/驾驶舱），GitHub 不是第五系统，是四系统的代码仓与点火后备层。昨晚定版四系统，本册只登记各系统项目仓库归属，防散、防忘、防重复建仓。仓头为 2026-12-28 11:55 前后 ls-remote 亲核，滚动更新以远端为准。

| 仓库 | 归属 | 用途 | 分支/仓头 |
|---|---|---|---|
| gonghailink/Second-Brain | 大脑+会员核+驾驶舱核+协同信件+图纸（主仓） | 四系统核心代码、mesh 信件、mesh/design 图纸、采集定时器 workflow、目录卡 | main f832947be（滚动） |
| gonghailink/octafuse-gateway | 总线 gw | 网关/器官/CLI/workbench-chat，生产 bundle bd6775d7（12-27 部署），其后本地推仓未部署 | mesh-v1 b2fece0d；main f3ec0051 |
| gonghailink/nexus-skills | Skill 大脑同步仓 | 超级 Skill/工作清单双席同版，指挥官回读待验 | main 450d733 |
| gonghailink/nexus-membership | 会员支付器官 | Stripeflare 钱包器官，主仓 verdict 调用，不双写；sellable=0 未收费 | nexus/membership-v1 171368f；main 4cd0bc5f |
| gonghailink/Davflare（fork 上游 fanchenggang/Davflare） | 网盘+团队工作台 | cloud/workbench.333200.xyz，自定义层见仓内 NEXUS-CUSTOM.md，禁丢弃本地提交同步 fork | main cf0f879（3.0.2 合并+Pages 修复） |
| gonghailink/aladdin-data（私仓） | 数据源采集湖 | 采集脚本与数据湖，三定时器 checkout 它 harvest；ingest 引擎 aladdin.333200.xyz 独立服务 | main 4f504db6 |

本地检出：sb434=主仓施工检出（并行线用独立 worktree）；repos/octafuse-gateway=gw；repos/nexus-skills、nexus-membership、davflare-check 同名对应。repos/Second-Brain 与 Second-Brain-ledger 为旧检出勿施工；hyperswitch-pull、gw-upgrade-replay 为外部参考/回放副本非团队正仓，不登记为系统仓。

规矩：新仓先登记本册再施工；一系统可多仓（器官仓），一仓不跨系统定版；GitHub schedule 只作兜底对账，主定时 CF Cron（一主一备一哨，见 data-fusion-chain-record-20261228）。
