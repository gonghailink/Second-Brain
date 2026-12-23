# 20引擎功能备注册详细版

掌舵人2026-12-22 18:04：备注越详细越好，防失忆。改引擎先改本表再改代码。
生产gw 0/20未部署（部署已点头在制）；price=null；开关归会员件、总线无数据开关。
调用链：面板/MCP→会员开关can_use→总线能力票验签→引擎→执行账回执。

## 健康 `health`
- 功能：总线/引擎健康检查，团队内部面
- 怎么调：POST带能力票 team/admin；路由 `/engines/health/check`；MCP `health__check`
- 运行层：A_bus；会员门：team_only
- 数据绑定：DB
- 降级：无db亦真读注册表
- 永不：不公开给用户

## 意义引擎 `semantic-column`
- 功能：本人workspace条目检索（标题/来源，不出正文）；embedding故障时关键词降级明标
- 怎么调：POST q关键词 limit<=50；路由 `/engines/semantic-column/search`；MCP `semantic_column__search`
- 运行层：B_isolated_execution；会员门：basic
- 数据绑定：BRAIN_DB只读
- 降级：embedding故障关键词降级明标 model_hops0
- 永不：正文永不出 跨workspace拒

## 军师 `junshi`
- 功能：炼金信号采集→判决闸：≥3带标签新鲜信号无红才过，否则待补；不卖、掌舵人终裁
- 怎么调：POST layer+subject；路由 `/engines/junshi/assess`；MCP `junshi__assess`
- 运行层：A_bus；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：信号不足恒待补
- 永不：不卖 掌舵人终裁 不编数

## 线图 `chart`
- 功能：本人数据按日出图，十二图型、八维判定色+新鲜度，只看不交易
- 怎么调：POST chart_type十二选一；路由 `/engines/chart/render`；MCP `chart__render`
- 运行层：A_bus；会员门：basic（chart_basic/advanced_charts）
- 数据绑定：BRAIN_DB只读
- 降级：无源no_source明标
- 永不：只看不交易 trade拒

## 观势 `guanshi`
- 功能：大脑唯一问答面（团队内部）：证据筛选+判决呈现，恒待补、55B只筛选
- 怎么调：POST question team/admin；路由 `/engines/guanshi/ask`；MCP `guanshi__ask`
- 运行层：A_bus；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：恒待补 screening_only
- 永不：不对公众 55B只筛选

## 审计 `audit`
- 功能：本人workspace事件审计查询，payload永不出
- 怎么调：POST limit<=200；路由 `/engines/audit/query`；MCP `audit__query`
- 运行层：A_bus；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：无db降级不造数
- 永不：payload永不出

## 协同聊天 `collab-chat`
- 功能：mesh事件增量轮询（2分钟节律，非真实时），凭证类主题拒绝
- 怎么调：POST channel_id+cursor；路由 `/engines/collab-chat/poll`；MCP `collab_chat__poll`
- 运行层：A_bus；会员门：basic
- 数据绑定：DB
- 降级：2分钟轮询非真实时
- 永不：凭证主题拒 post未接

## 通知 `notification`
- 功能：本人收件箱：他人动作事件元数据，payload不出
- 怎么调：POST since窗口；路由 `/engines/notification/list-inbox`；MCP `notification__list_inbox`
- 运行层：A_bus；会员门：basic
- 数据绑定：BRAIN_DB只读
- 降级：无已读表以窗口算未读
- 永不：payload不出 ack未接

## 数据售卖 `data-sale`
- 功能：数据目录聚合（不出内容）；定价未定、不可售、交易0
- 怎么调：POST catalogue；路由 `/engines/data-sale/catalogue`；MCP `data_sale__catalogue`
- 运行层：A_bus；会员门：advanced（data_sale）
- 数据绑定：BRAIN_DB只读
- 降级：sellable0 pricing null
- 永不：内容不出 交易0

## 开发者生态 `developer-ecosystem`
- 功能：开发者/厂商申请状态检查；生态开关默认关，厂商永不碰总线/大脑/凭证
- 怎么调：POST application查询；路由 `/engines/developer-ecosystem/status-check`；MCP `developer_ecosystem__status_check`
- 运行层：A_bus；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：生态开关默认关 approved仍不放行
- 永不：厂商不碰总线大脑凭证

## ERP工单 `erp`
- 功能：工单锚点+审计链只读；手动/半自动/全自动三档，保留动作永不自动
- 怎么调：POST order锚点；路由 `/engines/erp/audit-log`；MCP `erp__audit_log`
- 运行层：A_bus；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：写动作未接明标
- 永不：保留动作永不自动 自批拒

## 矩阵社交 `matrix-social`
- 功能：多AI群聊审计面；平台/厂商/用户三开关默认全关，第三方AI标身份可审计可移除
- 怎么调：POST audit查询；路由 `/engines/matrix-social/audit_log`；MCP `matrix_social__audit_log`
- 运行层：A_bus；会员门：advanced（matrix_social）
- 数据绑定：BRAIN_DB只读
- 降级：三开关默认全关
- 永不：第三方AI标身份 Key存用户层

## 大脑文章 `brain-article`
- 功能：本人workspace文章树/计数/元数据导航，正文不出；embedding故障期写阻断
- 怎么调：POST navigate limit100；路由 `/engines/brain-article/navigate`；MCP `brain_article__navigate`
- 运行层：A_bus；会员门：basic（brain_navigate）
- 数据绑定：BRAIN_DB只读
- 降级：embedding故障写阻断
- 永不：正文不出 删除保留域

## 数据主权 `user-data-sovereignty`
- 功能：本人数据导出摘要；他人原始数据连管理员不可见，聚合逐类同意默认关
- 怎么调：POST export_summary；路由 `/engines/user-data-sovereignty/export-summary`；MCP `user_data_sovereignty__export_summary`
- 运行层：A_bus；会员门：basic
- 数据绑定：BRAIN_DB只读
- 降级：聚合同意默认关 min50
- 永不：他人原始连管理员拒

## 认证 `auth`
- 功能：会话校验（token只比哈希、永不回显），冻结/移除拒绝
- 怎么调：POST session_ref；路由 `/engines/auth/verify-session`；MCP `auth__verify_session`
- 运行层：A_bus；会员门：basic
- 数据绑定：BRAIN_DB只读
- 降级：无过期字段不编造
- 永不：token哈希永不回显 登录注册排除

## 会员开关 `membership-switch`
- 功能：权益判定can_use：基础免费/高级默认关需有效授权/管理员直通；开关归会员件、总线无数据开关
- 怎么调：POST feature can_use；路由 `/engines/membership-switch/can-use`；MCP `membership_switch__can_use`
- 运行层：A_bus；会员门：basic
- 数据绑定：BRAIN_DB只读
- 降级：表缺失静态种子明标
- 永不：禁区连管理员拒 price null

## 管理员超集 `admin-superset`
- 功能：管理员=公共用户全部功能+管理面自检，无会员门、同界面同路径
- 怎么调：POST superset_check；路由 `/engines/admin-superset/superset-check`；MCP `admin_superset__superset_check`
- 运行层：A_bus；会员门：team_only
- 数据绑定：none
- 降级：注册表实算20
- 永不：平台总关仍拦管理员 原始数据不破

## 阿拉丁采集 `collection`
- 功能：采集源注册表/目录只读；点火须指挥官令，注册≠运行
- 怎么调：POST catalogue；路由 `/engines/collection/catalogue`；MCP `collection__catalogue`
- 运行层：B_isolated_execution；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：注册≠运行
- 永不：点火指挥官令 内容不出

## 备份 `backup`
- 功能：备份清单+保留最新2份计划；删除须掌舵人批准
- 怎么调：POST keep2_plan；路由 `/engines/backup/keep2-plan`；MCP `backup__keep2_plan`
- 运行层：B_isolated_execution；会员门：team_only
- 数据绑定：BRAIN_DB只读
- 降级：R2未绑明标
- 永不：删除掌舵人批准 正文不出

## 通话占位 `call-placeholder`
- 功能：通话面OFF_RESERVED灰显占位，含管理员全关；开通四闸齐才许拨
- 怎么调：POST placeholder；路由 `/engines/call-placeholder/placeholder`；MCP `call_placeholder__placeholder`
- 运行层：A_bus；会员门：platform_off
- 数据绑定：none
- 降级：OFF_RESERVED四闸未齐
- 永不：含管理员全关 不造通话
