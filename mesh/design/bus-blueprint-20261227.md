# 总线系统开发图纸（2026-12-27 定版，独立成册）

## 定性
- 四系统之一：大脑记智慧图纸／**总线拉线接器官**／会员管档位支付权限开关／驾驶舱用户面。不另起第五系统，器官引擎数据源挂总线。
- 总线只拉线、接线、转发、读会员结论验票；不持有档位/权限/开关判定，不自判 can_use。
- 会员判定已从总线代码卸载（只读 membershipVerdict、judge_source='membership'、wiring_only、无结论 fail-closed）；生产部署切判须回读后才销账，不冒充已生产卸载。

## 走线定版
- **内部总线直通**：驾驶舱内部功能集成到 gw 总线对接（两群/ERP/管理员/审计/备份/协同/开发者），内部可信默认放行、不设层级权限，管理方便、内部不容易受到攻击。
- **外部会员验票**：外部用户功能经总线读会员结论验票，会员系统管套餐开关收费；用户只在驾驶舱购买，会员地址不暴露。
- 驾驶舱只做面、同源进总线、不直连器官；外部碰内部面拒绝且不漏标题，攻击面只剩外部入口一处验票。
- 保留域 stop_for_james：钱/凭证/物理/删除/对外承诺/生产切判/首收/许可/首装首抓；matrix/call OFF_RESERVED、军师 API NEVER_SOLD 全关含管理员；未知 fail-closed。

## 器官挂载
- 内部十四功能已登记 gw cockpit-internal 模块：内部七件直通、外部四件会员开关、语言免费、matrix/call 预留全关；七器官接线表 groups wired、erp/admin/collab partial、audit/backup/developer pending，未接真源不冒充。
- 两群真源经 gw mesh_read 接同源面，令牌只在服务端、不进浏览器；无令牌/故障/超限 503，不伪造消息。
- Freefall 手脚模块化集成总线（非 Workers）：装用户/席位自己电脑，总线发任务收状态，屏幕帧留本地，先只读/指导、动手须授权，外部会员开关默认关；未配对未驱动不冒充。
- CloudSSH 是总线功能、不是指挥官本地软件；指挥官电脑不暴露公网、不装 CloudSSH；总线工具面未同步前不冒充可用。
- 天气器官挂总线：MET Norway 主源免费可商用、NWS 辅源，缓存署名，失败诚实 `--°`；付费源停报掌舵人。

## gw 操作面
- 八面：ops.knock / dispatch / artifact.verify / checklist / quality / hands / presence / audit；本地影子已建，生产未翻真数。
- 内部协同与总线不设层级权限，权限只在外部入口会员开关；审计留痕但不卡人。
- 骨架会员优先开发，怎样完美怎样来；接近完美才定版。

## 缺口谁动
- 唯一操作人：audit/backup/developer 接真源、erp/admin/collab 转发补全、生产切判部署回读截图。
- 指挥官单队列验收回读；掌舵人管保留域，现不用动手。
- sellable=0、charging=false。

## 数据源融合器官（2026-12-28 对齐，掌舵人令）
- 挂总线不另起第五系统：一本源账（127源一行一源，sellable硬闸0）+一个判定器（可采/可供/可售/可研判四结论同刻，锁缺一格全关）+一个供数口（过会员票，CLI挂data器官，军师API不卖）。
- 同时采集同步：round_id批次账（应到/实到/缺谁/迟到/FAIL），(round_id,source)幂等；一主一备一哨：CF Cron主定时第一、GitHub低频对账兜底第二、本地脚本哨兵第三。GBA首轮落账前weekly不动，取消旧定时器报掌舵人。
- GitHub不是第五系统：仓库登记册见Skill REPO-REGISTRY.md与mesh/design/repo-registry-20261228.md，新仓先登记再施工。
- 全链正本：mesh/design/data-fusion-chain-record-20261228.md。
