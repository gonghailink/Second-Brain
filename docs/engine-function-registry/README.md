# 20 引擎功能备注册（防失忆正本）

掌舵人 2026-12-22 18:04 令：备注好各个引擎的功能，不然失忆了不知道就麻烦了。

口径：中文名/功能/路由/MCP工具/运行层/会员门。开关归会员件、总线不设数据开关（17:05 定版）；基础免费、高级默认关、管理员直通。状态：本地真适配器 20/20、engines 26/26（17:36）；生产 gw 0/20 未部署，部署已点头在制；price=null。

| # | id | 中文名 | 功能 | 路由 | MCP工具 | 层 | 会员门 |
|---|---|---|---|---|---|---|---|
| 1 | health | 健康 | 总线/引擎健康检查，团队内部面 | `/engines/health/check` | `health__check` | A总线内 | team_only |
| 2 | semantic-column | 意义引擎 | 本人workspace条目检索（标题/来源，不出正文）；embedding故障时关键词降级明标 | `/engines/semantic-column/search` | `semantic_column__search` | B防爆舱 | basic |
| 3 | junshi | 军师 | 炼金信号采集→判决闸：≥3带标签新鲜信号无红才过，否则待补；不卖、掌舵人终裁 | `/engines/junshi/assess` | `junshi__assess` | A总线内 | team_only |
| 4 | chart | 线图 | 本人数据按日出图，十二图型、八维判定色+新鲜度，只看不交易 | `/engines/chart/render` | `chart__render` | A总线内 | basic(chart_basic/advanced_charts) |
| 5 | guanshi | 观势 | 大脑唯一问答面（团队内部）：证据筛选+判决呈现，恒待补、55B只筛选 | `/engines/guanshi/ask` | `guanshi__ask` | A总线内 | team_only |
| 6 | audit | 审计 | 本人workspace事件审计查询，payload永不出 | `/engines/audit/query` | `audit__query` | A总线内 | team_only |
| 7 | collab-chat | 协同聊天 | mesh事件增量轮询（2分钟节律，非真实时），凭证类主题拒绝 | `/engines/collab-chat/poll` | `collab_chat__poll` | A总线内 | basic |
| 8 | notification | 通知 | 本人收件箱：他人动作事件元数据，payload不出 | `/engines/notification/list-inbox` | `notification__list_inbox` | A总线内 | basic |
| 9 | data-sale | 数据售卖 | 数据目录聚合（不出内容）；定价未定、不可售、交易0 | `/engines/data-sale/catalogue` | `data_sale__catalogue` | A总线内 | advanced(data_sale) |
| 10 | developer-ecosystem | 开发者生态 | 开发者/厂商申请状态检查；生态开关默认关，厂商永不碰总线/大脑/凭证 | `/engines/developer-ecosystem/status-check` | `developer_ecosystem__status_check` | A总线内 | team_only |
| 11 | erp | ERP工单 | 工单锚点+审计链只读；手动/半自动/全自动三档，保留动作永不自动 | `/engines/erp/audit-log` | `erp__audit_log` | A总线内 | team_only |
| 12 | matrix-social | 矩阵社交 | 多AI群聊审计面；平台/厂商/用户三开关默认全关，第三方AI标身份可审计可移除 | `/engines/matrix-social/audit_log` | `matrix_social__audit_log` | A总线内 | advanced(matrix_social) |
| 13 | brain-article | 大脑文章 | 本人workspace文章树/计数/元数据导航，正文不出；embedding故障期写阻断 | `/engines/brain-article/navigate` | `brain_article__navigate` | A总线内 | basic(brain_navigate) |
| 14 | user-data-sovereignty | 数据主权 | 本人数据导出摘要；他人原始数据连管理员不可见，聚合逐类同意默认关 | `/engines/user-data-sovereignty/export-summary` | `user_data_sovereignty__export_summary` | A总线内 | basic |
| 15 | auth | 认证 | 会话校验（token只比哈希、永不回显），冻结/移除拒绝 | `/engines/auth/verify-session` | `auth__verify_session` | A总线内 | basic |
| 16 | membership-switch | 会员开关 | 权益判定can_use：基础免费/高级默认关需有效授权/管理员直通；开关归会员件、总线无数据开关 | `/engines/membership-switch/can-use` | `membership_switch__can_use` | A总线内 | basic |
| 17 | admin-superset | 管理员超集 | 管理员=公共用户全部功能+管理面自检，无会员门、同界面同路径 | `/engines/admin-superset/superset-check` | `admin_superset__superset_check` | A总线内 | team_only |
| 18 | collection | 阿拉丁采集 | 采集源注册表/目录只读；点火须指挥官令，注册≠运行 | `/engines/collection/catalogue` | `collection__catalogue` | B防爆舱 | team_only |
| 19 | backup | 备份 | 备份清单+保留最新2份计划；删除须掌舵人批准 | `/engines/backup/keep2-plan` | `backup__keep2_plan` | B防爆舱 | team_only |
| 20 | call-placeholder | 通话占位 | 通话面OFF_RESERVED灰显占位，含管理员全关；开通四闸齐才许拨 | `/engines/call-placeholder/placeholder` | `call_placeholder__placeholder` | A总线内 | platform_off |

计数：20 = A总线内17 + B防爆舱3（collection/semantic-column/backup）；会员门 basic8 / advanced2 / team_only9 / platform_off1（call-placeholder）。

防失忆三处：①本表入 second-brain 仓 docs/engine-function-registry/；②书办登记 FP-09（embedding 恢复后指挥官亲写入脑正本+D1回读销账）；③gw admin「引擎器官」栏目卡（部署后后台可见）。改引擎先改本表再改代码。
