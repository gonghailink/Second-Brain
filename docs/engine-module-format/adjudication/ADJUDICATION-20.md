# 20引擎模块逐件裁层（草案，2026-12-22）

原则：自家引擎默认全总线运行；重/险才隔离防爆舱，仍归总线登记调度审计。
真数：生产接通20/20入仓、UI后端12/20、已部署0、生产gw 0/20、可开卖0。数值成本仅试点3件有据，其余null待实测，不猜生产值。

层级计数：{'A_bus': 17, 'B_isolated_execution': 3}；kind计数：{'builtin': 13, 'mcp_adapter': 1, 'workflow': 6}。

|引擎|kind|tier|roles草案|UI|依据|待裁|
|---|---|---|---|---|---|---|
|admin-superset|builtin|A_bus|team,admin|injected_12of20|超集检查轻量规则|admin_action动作清单逐件分级|
|audit|builtin|A_bus|team,admin|injected_12of20|hash链追加/查询轻量|export范围与保留期|
|auth|builtin|A_bus|public,user,team,admin|injected_12of20|鉴权必须总线内单入口|bootstrap首admin/令牌scope表|
|backup|workflow|B_isolated_execution|team,admin|not_injected_503|打包/搬运/回读重活防爆舱，调度归总线|首包/解密复核/keep2删除批|
|brain-article|workflow|A_bus|team,admin|injected_12of20|文章治理总线内，embedding为外部器官|embedding恢复后亲写回读|
|call-placeholder|builtin|A_bus|user,team,admin|injected_12of20|仅占位闸判断；媒体面未开通|开通四闸/免费额度实测|
|chart|builtin|A_bus|user,team,admin|injected_12of20|渲染派生轻量，用户钥匙只引用|用户源字段识别/新鲜度口径|
|collab-chat|builtin|A_bus|user,team,admin|not_injected_503|DO会话在总线内，2分钟轮询不冒充实时|实时分级/事件写预算|
|collection|workflow|B_isolated_execution|team,admin|injected_12of20|注册表A面+采集重活B防爆，点火指挥官令|89源逐源成本/日调用量|
|data-sale|builtin|A_bus|user,developer,team,admin|not_injected_503|许可/开关判断轻量；卖数0|定价/法律/支付保留域|
|developer-ecosystem|builtin|A_bus|developer,vendor,team,admin|not_injected_503|审核/开关总线内，厂商代码不进进程|scope白名单/分成口径|
|erp|workflow|A_bus|user,team,admin|not_injected_503|工单状态机总线内|三档自动边界逐动作表|
|guanshi|workflow|A_bus|team,admin|not_injected_503|选源/呈数总线内，55B只筛选|盲测/来源独立性口径|
|health|builtin|A_bus|team,admin|injected_12of20|试点已跑通；注:试点roles含public与卡internal冲突待裁|public可见面裁定|
|junshi|workflow|A_bus|team,admin|not_injected_503|四层合判总线内，模型外部器官；不卖|盲测0/10判定日12-25|
|matrix-social|builtin|A_bus|user,vendor,team,admin|not_injected_503|群状态DO总线内，第三方AI受限接口|收费档位/审核口径|
|membership-switch|builtin|A_bus|public,user,team,admin|injected_12of20|开关判断轻量，管理员无门|价格null保留域|
|notification|builtin|A_bus|user,team,admin|injected_12of20|入箱/去重轻量，外部渠道保留|ack已读表/外部渠道批准|
|semantic-column|mcp_adapter|B_isolated_execution|user,team,admin|injected_12of20|检索编排总线登记，索引/重排重活防爆；试点已跑|真无API站三锁/盲评|
|user-data-sovereignty|builtin|A_bus|user,team,admin|injected_12of20|主权闸总线内，管理员不看他人原始|聚合最小群/同意文案法律审|

## 防爆舱与子动作
- B层3件：backup/collection/semantic-column（搬运、采集、索引重排）。
- C子动作不整引擎隔离：auth发牌冻结、backup删除解密、data-sale支付定价、developer厂商代码、erp保留动作、membership付费授予、notification外部渠道、sovereignty删除导出、call媒体面。
- health角色冲突：试点public可见 vs 接口卡internal，待主席裁，未擅改。

判定：待补。草案可进验收闸预检，不可直接导入生产；逐件补cost实测/expected_daily_calls/handler或upstream后才importable。
