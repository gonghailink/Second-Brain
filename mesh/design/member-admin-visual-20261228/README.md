# 会员管理员可视化（本地实物，未部署）

主席带线 2026-12-28 施工：管理员登录 + 用户列表，复用
`admin-member-overview-20261226/overview.py` 只读面，不另建用户册。

## 跑起来
```bash
cd ~/workspace/brain-maintenance/member-admin-visual-20261228
python3 app.py            # http://127.0.0.1:8765/login
python3 verify.py         # 16/16
```
本地演示登录：`boss@example.com / demo-admin`（仅本地样本；
可用 `MEMBER_ADMIN_DEMO_PASSWORD` 覆盖。生产须换正式鉴权。）

## 页面
- `/login` 管理员登录（错密码/非管理员 401，session cookie HttpOnly+SameSite=Lax）
- `/users` 用户列表：总用户/管理员/付费开通/四档人数，逐人邮箱/角色/档位价格/
  开通/开通时间/状态/存储用量配额/权益，邮箱搜索+档位筛选
- `/api/users` 同数据 JSON（未登录 401），`/logout`，`/health`

## 边界（不冒充）
样本 5 用户（管理员1+四档各1），非生产实时数据；未部署、未接生产库/gw/支付；
deployed=False、sellable=0、charging=false、只读不改档不收费，真数 0/118 未翻。
生产缺口：正式管理员鉴权 + 生产用户列表实时回读 + 部署，掌舵人放行后做。

## 本地偏好持久层（可选）
默认仍为内存样本；设置 `MEMBER_ADMIN_STATE_PATH=/path/preferences.json`
后，语言/称呼、线图、媒体、皮肤偏好以白名单 JSON 原子落盘（0600），
重启恢复。BYO-Key、session、锁屏状态永不落盘；未知字段、类型错误、
损坏文件具名拒绝并 fail-closed，不回退冒充。生产用户层存储仍等掌舵人放行。

## 管理面安全底座
会话默认8小时过期并在登录时轮换；全部POST拒绝跨站来源与超65,536B
请求体；PUT/PATCH/DELETE返回405；响应默认no-store并带CSP等安全头。
这只是本地底座，不等于生产正式鉴权或已部署。
登录防爆破：同一来源+邮箱300秒内失败5次锁定300秒，锁定期间正确
密码也返回429；成功登录清零，审计不记密码。

审计落盘（可选）：设 `MEMBER_ADMIN_AUDIT_PATH=/path/audit.jsonl` 后审计为追加式哈希链，重启回读校验、篡改阻启动；不设则内存样本。

## 会员注册（本地待验证）
`/register` 公开登记页，`/cockpit/registration` 管理员待验证列表。
一邮箱一账号：加号别名归一、Gmail/googlemail 点号别名归一；不搞养号、
不接微信。提交只登记 `pending_email_verification`，默认免费档，
不创建正式账号、不发邮件、不收费；密码只留 PBKDF2 盐哈希，
验证令牌只留哈希，审计不记密码。正式注册等正式鉴权+邮箱验证接线+
驾驶舱完成亲看+掌舵人放行。

## 用户数据主权（本地样本）
`/cockpit/privacy`：数据主权归用户、隔离存储，管理员不看他人原始数据；
只用经同意的去标识聚合，非脱敏全量不用，同意默认关、可撤销。
导出只登记清单不冒充可下载，删除只登记待身份与法律复核不冒充已删除。
生产导出/删除等正式鉴权+生产存储+法律复核+掌舵人放行。

## 找回密码（本地待投递）
`/forgot` 公开登记页，`/cockpit/password-reset` 管理员待投递列表。
邮箱存在与否返回同一结果防枚举；只登记 pending_email_delivery，
不发邮件、不改密码，令牌只留哈希、30分钟过期。执行重置关死 403。
正式重置等邮件投递接线+正式鉴权+驾驶舱完成亲看+掌舵人放行。

注册持久层（可选）：设
`MEMBER_ADMIN_REGISTRATION_PATH=/path/registrations.json` 后，待验证/
已验证待放行登记以只含盐哈希与令牌哈希的 JSON 原子落盘（0600），
重启恢复；损坏或含明文字段的文件具名拒绝并阻启动，落盘失败回滚
不冒充登记成功。不设则内存样本。仍不发邮件、不创建正式账号。

## 驾驶舱骨架（先骨架，后全息设计）
`/cockpit/skeleton` 与 `/api/cockpit/skeleton?tier=free|entry|medium|advanced`：
六区（顶栏/左栏大类/中心舞台/右栏图表/底部输入/覆盖层）、左栏六大类、
中心大脑永不换、右栏六格图表按会员档解锁（免费2格、高级6格），
全部34面归位闭合。`cockpit_skeleton.py` 只持骨架契约，不持贾维斯
全息皮肤资产；设计预览不落面，设计接入关死403。骨架搞定并经掌舵人
亲看后，再按全息贾维斯模式设计和接入。未部署、真数0/118未翻。

骨架导航：`/cockpit/skeleton/nav?category=tools` 与
`/api/cockpit/skeleton/nav?face=charts`，34面归位六大类闭合，
面包屑/返回/上一面/下一面由 `skeleton_router.py` 状态机持有，
预留面灰显不可激活。以后贾维斯全息皮肤只渲染这套状态，
不另发明导航。未部署、真数0/118未翻。

骨架挂载与生命周期：`/cockpit/skeleton/mounts` 每面恰一挂载（区域/
大类/页面/数据口/状态闭集）；`/cockpit/skeleton/lifecycle` 状态只能按
具名事件合法迁移（fetch_start/fetch_empty/fetch_error/
fetch_sample_ready/tier_locked/reserved/retry/refresh/upgrade），
非法迁移具名拒绝不静默，预留面不可激活、管理员同灰，
ready_production 生产闸齐前不可达。`skeleton_mounts.py` 与
`skeleton_lifecycle.py` 只持骨架契约，贾维斯全息皮肤以后只渲染挂载
与状态、只发事件，不另发明数据口、状态、事件或导航。未部署、
真数0/118未翻。

骨架权限闸：`/cockpit/skeleton/permissions?role=user|admin&tier=free`
判定在会员系统、总线只拉线核验 can_use、不双写，皮肤以后只渲染
access_state 不自己判权限。普通用户允许12面、管理员/内部19面灰显、
预留3面灰显，升档不打开内部面；管理员超集允许31面且无会员档位
限制（右栏六格全开），但预留3面管理员同灰不绕过。图表格档位锁
与预留灰显不混标，总线与会员地址永不暴露给皮肤。未部署、
真数0/118未翻。

骨架底部输入路由：`/cockpit/skeleton/input` 自家大脑优先、默认
私密、默认对象我的大脑，左下加号切换说话对象与附件，矩阵社交
与通话预留灰显管理员同灰，麦克风未开启。34面导航关键词路由
闭合，问答/搜索只登记待处理不编答案，审计不记私密原文。
`skeleton_input.py` 只持骨架路由契约，贾维斯全息皮肤以后只渲染
底部栏、只转发原文，不自己判路由与权限。未部署、真数0/118未翻。

骨架皮肤接入契约：`/cockpit/skeleton/skin-contract` 以后贾维斯全息
皮肤接入前，清单必须恰好覆盖六区、左栏六大类、中心槽、右栏六格、
全部34面、生命周期状态与事件、权限状态、底部输入对象；缺项、自创、
重复、换中心大脑、开预留面、露总线或会员地址、未知键全部具名拒绝。
`skeleton_skin_contract.py` 只校验清单，契约过关不等于设计已接入；
接入仍关死403，等骨架验收、掌舵人亲看与生产闸。未部署、真数0/118未翻。

骨架事件信封：`/cockpit/skeleton/events` 以后贾维斯全息皮肤只能发
具名事件信封（事件编号/幂等键/序号/动作/面/角色/档位/载荷），
九种动作与载荷白名单写死；骨架统一验权限、预留灰显、生命周期与
图表格档位锁，判定在会员系统、总线只核验 can_use。事件不带密钥，
审计不记私密原文；`skeleton_events.py` 预览只算幂等指纹，不执行、
不落状态，派发仍关死403。未部署、设计未接入、真数0/118未翻。

AI脸对话：`/cockpit/skeleton/ai-face` 把AI的脸融合进主界面中心舞台，
中心大脑永不换，底部输入对话。眼睛是用户自己的摄像头，默认关闭，
用户亲手同意才开，只在本地预览，画面不上传、不录制、不存储、
不做人脸识别，麦克风不开；同意只在本会话有效，随时撤销，
退出/锁屏/页面隐藏自动关闭，管理员不能替用户同意。
`skeleton_ai_face.py` 持16种表情与同意状态机，画面上传关死403。
未部署、设计未接入、真数0/118未翻。

文字/AI脸切换：`/cockpit/skeleton/chat-mode` 一个切换按钮，默认文字
对话，点切AI脸动态对话、再点切回。切换不等于同意摄像头：眼睛是
用户摄像头默认关闭，另行亲手同意才开、只本地预览不上传不录制，
切回文字关眼睛并撤销同意，管理员不能替用户切换或同意。
`skeleton_chat_mode.py` 持模式与同意分离状态机。未部署、设计未接入、
真数0/118未翻。

驾驶舱图纸正本：`COCKPIT-BLUEPRINT.md`（骨架优先、全息后接入；文字/AI脸一键切换，摄像头开眼须用户同意、只本地预览）。

骨架响应式布局契约：`/cockpit/skeleton/responsive` 三档断点
手机240-640单栏/平板641-1024两栏/桌面1025-5120三栏连续无缝，
六区每档全在，中心大脑每档可见永不换，底部输入常驻，
文字/AI脸切换按钮每档可见，摄像头指示灯永不被布局隐藏，
预留灰显每档同灰，无横向溢出。`skeleton_responsive.py` 只持
断点契约，贾维斯皮肤以后只按此渲染、不另发明断点；预览不执行、
布局永不开摄像头，接入关死403。未部署、设计未接入、真数0/118未翻。

骨架无障碍契约：`/cockpit/skeleton/accessibility` 六区地标、闭合
焦点顺序、键盘全操作、焦点永远可见，读屏名称与播报区写死，
颜色永不单独编码、八维判定色必带文字，摄像头指示灯有文字有光
并播报，切换按钮 aria-pressed，预留灰显 aria-disabled 不可激活，
减动效停旋转与动画。`skeleton_accessibility.py` 只持无障碍契约，
贾维斯皮肤以后只按此渲染、不另发明焦点顺序；预览不执行、
设置永不开摄像头，接入关死403。未部署、设计未接入、真数0/118未翻。

骨架多语言契约：`/cockpit/skeleton/i18n` 12语言闭集、默认英文、
通用设置一个按钮切换，骨架文案键闭集，缺译具名回退不静默，
证据原文与语言标签永保留、翻译永不冒充原文，查询原词译词并行、
回答用用户语言。`skeleton_i18n.py` 只持语言契约，贾维斯皮肤以后
只按此渲染、不另加语言；预览不执行、设置永不开摄像头，接入
关死403。未部署、设计未接入、真数0/118未翻。

骨架状态恢复契约：`/cockpit/skeleton/restore` 刷新只恢复白名单
（版本/大类/当前面/对话模式/语言/图表格/锁屏）；摄像头同意与开眼、
会话、密码、钥匙、私密对话原文与画面永不恢复，切换不等于同意。
角色与档位每次恢复由会员系统重新判定，快照不授予权限，总线只核验
can_use；预留面恢复仍灰显管理员同灰，锁屏恢复仍锁屏，过期快照
具名回退骨架首页。`skeleton_restore.py` 只持恢复契约，贾维斯皮肤
以后只按此渲染；预览不执行、恢复永不开摄像头，接入关死403。
未部署、设计未接入、真数0/118未翻。

- 故障隔离契约：`/cockpit/skeleton/fault`，`skeleton_fault.py` 只持隔离契约，单面崩不拖垮驾驶舱，摄像头故障关眼撤同意，权限核验失效不放行；贾维斯皮肤以后只按这套渲染。
- 离线降级契约：`/cockpit/skeleton/offline`，`skeleton_offline.py` 只持离线契约，断网具名不冒充在线、旧缓存标旧、会员判定不离线编造、私密原文不排队、离线关摄像头撤同意；贾维斯皮肤以后只按这套渲染。
- 左栏契约：`/cockpit/skeleton/left-rail`，`skeleton_left_rail.py` 只持左栏契约，六大类闭合34面归位、徽标无核实来源不编数、预留灰显管理员同灰、折叠不藏切换按钮与摄像头指示灯；贾维斯皮肤以后只按这套渲染。
- 顶栏契约：`/cockpit/skeleton/topbar`，`skeleton_topbar.py` 只持顶栏契约，八槽闭合、时钟时区具名、天气无核实来源不编数、旧天气标旧、永不请求精确位置、摄像头指示灯不隐藏；贾维斯皮肤以后只按这套渲染。
- 右栏图表格契约：`/cockpit/skeleton/right-rail`，`skeleton_right_rail.py` 只持右栏契约，六格两列三行、档位锁免费2/入门3/中级5/高级6管理员超集六格、两类线图同等自选十二图、形状推荐、来源/新鲜度/八维判定色必带、无核实来源数值不编造、旧数据样本不冒充新鲜、用户钥匙用户层只查看不交易；贾维斯皮肤以后只按这套渲染。
- 中心舞台契约：`/cockpit/skeleton/centre-stage`，`skeleton_centre_stage.py` 只持中心舞台契约，六槽闭合中心大脑永不换、星云星是知识星点不是装饰环、无核实图谱星数不编造样本标样本、主题四皮肤与玻璃/光强/旋转/星点四控制、减动效停旋转、显示设置一个总入口、一个按钮文字/AI脸切换、切换不等于摄像头同意、管理员不能代切换代同意；贾维斯皮肤以后只按这套渲染。
- 覆盖层契约：`/cockpit/skeleton/overlay`，`skeleton_overlay.py` 只持覆盖层契约，五件闭集（锁屏/不可逆确认/确认对话框/预留灰显通知/详情抽屉）、锁屏不被Esc/背景/取消关掉只能重新鉴权且关摄像头撤同意、Esc永是取消关闭并回焦、不可逆须打字确认加第二步且背景关不掉、预留灰显管理员同灰不可激活、摄像头指示灯在覆盖层之上永不被覆盖；贾维斯皮肤以后只按这套渲染。

骨架验收包：`SKELETON-ACCEPTANCE.md` 对照图纸逐项核六区+34面
归位+文字/AI脸切换与摄像头同意+横切契约，列已齐/缺口/生产
六闸0/6，含本地启动（`python3 app.py` 后开
http://127.0.0.1:8765/login）与亲看顺序。verify 全量 817/817。
本地样本未部署、设计未接入、真数0/118未翻。

正式鉴权适配器（生产闸准备）：`formal_auth.py`。默认 local_demo
本地样本演示登录照旧；`MEMBER_ADMIN_AUTH_MODE=production` 时演示
关死，须环境注入 `MEMBER_ADMIN_EMAIL`（非 example 域）+
`MEMBER_ADMIN_PASSWORD_PBKDF2`（pbkdf2_sha256$迭代>=600000$盐$哈希，
保险库注入不写仓），配置缺失/弱密码/低迭代具名拒绝不回退演示，
会话 cookie 加 Secure。配置齐不等于正式鉴权闸已过（仍0/6），
未部署、sellable=0、charging=false、真数0/118。verify 831/831。

发布前预检聚合器（生产闸准备）：`release_preflight.py`，CLI
`python3 release_preflight.py [--json]`（有卡点退出码2）。一次核清
正式鉴权/生产回读/持久层三路径/实物清单四路配置，缺什么具名报
什么，只报变量名永不回显值；放行面/API 带 `preflight`。配置齐
只叫 config_ready，六闸恒0/6、deploy_allowed恒False，未部署、
sellable=0、charging=false、真数0/118。verify 838/838。

持久层备份/恢复演练（生产闸准备）：`persistence_backup.py`，CLI
`python3 persistence_backup.py backup|verify|preview DEST`。三路
持久文件（state/audit/registration）路径齐+0600才备份，目录0700
文件0600，manifest 只记逻辑名/字节/sha256 不记源路径，audit 过
哈希链，篡改/宽松权限具名拒绝；只恢复预览不执行，真恢复等
掌舵人放行。演练不等于备份四证已过（六闸0/6、备份0/4），
未部署、sellable=0、charging=false、真数0/118。verify 848/848。

发布包/回滚演练（生产闸准备）：`release_bundle.py`，CLI
`python3 release_bundle.py build|verify|preview DEST.tar.gz`。只收
顶层 .py/.md 白名单，样本 html/__pycache__/秘密文件不入包；
确定性 tar.gz 同内容同哈希，包内 manifest 只记逻辑名/字节/
sha256，verify 闭合校验、篡改/路径穿越具名拒绝；只回滚预览
不执行，真回滚等掌舵人放行。包齐不等于已部署（六闸0/6），
未部署、sellable=0、charging=false、真数0/118。verify 858/858。

部署冒烟演练（生产闸准备）：`release_smoke.py`，CLI
`python3 release_smoke.py [--json]`（有失败退出码2）。回环临时
端口实起服务10项实测：health闸关死、安全头、未登录重定向/API
401、登录页本地样本、错密码401、未知路由404、方法405、
checkout与放行API未登录401；只记检查名与状态码，不记响应体/
账号/密码/会话。冒烟全过不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 864/864。

启动配置闸（生产闸准备）：`runtime_guard.py`，CLI
`python3 runtime_guard.py`（坏配置退出码2）。默认只绑回环
127.0.0.1:8765，HOST 非回环具名拒绝、PORT 非1-65535整数
具名拒绝，SIGINT/SIGTERM 优雅停机。配置齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 870/870。

连接守护闸（生产闸准备）：`connection_guard.py`，CLI
`python3 connection_guard.py`（坏配置退出码2）。默认每连接10秒
超时、最多64条并发，超限503关死不占线程；环境
`MEMBER_ADMIN_SOCKET_TIMEOUT_SECONDS`（1-60）、
`MEMBER_ADMIN_MAX_CONNECTIONS`（1-512）有界可调。本地样本未部署，
sellable=0、charging=false，真数0/118，六闸0/6。
真实客户端IP判定闸（生产闸准备）：`client_ip.py`，CLI
`python3 client_ip.py`（坏配置退出码2）。默认不信转发头只认
对端防限流绕过；对端在 `MEMBER_ADMIN_TRUSTED_PROXIES`
（IP/CIDR 名单）内才解析 X-Forwarded-For 右端第一个不可信
地址，坏链回退对端。判定齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 878/878。

脱敏结构化访问日志闸（生产闸准备）：`access_log.py`，CLI
`python3 access_log.py`（坏配置退出码2）。默认关，环境
`MEMBER_ADMIN_ACCESS_LOG_PATH` 给路径才写 JSONL，只记时间/方法/
脱敏路径/状态/字节/耗时/IP哈希，永不记查询串/Cookie/邮箱/请求体；
文件0600、单代轮换，坏配置具名拒绝启动退出2。日志齐不等于已
部署（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 894/894。

就绪探针闸（生产闸准备）：`readiness_probe.py`，CLI
`python3 readiness_probe.py`（本地退出码2）。/health 200只证明
活着；/readyz 六闸未全过/配置卡点/清单不全/未部署任一成立即
503具名卡点，ready_for_traffic=False，只报卡点名不回显值。
探针齐不等于已部署（六闸0/6），未部署、sellable=0、
charging=false、真数0/118。verify 902/902。

优雅排空闸（生产闸准备）：`drain_guard.py`，CLI
`python3 drain_guard.py`（坏配置退出码2）。停机先翻 draining：
/readyz 503具名、业务新请求503、探针仍可探，等在途清零或
`MEMBER_ADMIN_DRAIN_SECONDS`（默认5、0-30）超时再 shutdown。
闸齐不等于已部署（六闸0/6），未部署、sellable=0、
charging=false，真数0/118。verify 912/912。

请求关联ID闸（生产闸准备）：`request_id.py`，CLI
`python3 request_id.py`（闸关死退出码2）。每响应头回带
X-Request-Id，服务端生成 req_<32hex>，客户端自带仅严格匹配
[A-Za-z0-9_-]{8,64} 才沿用、坏值丢弃改生成永不回显；访问日志
同记 request_id 串联排障，ID只作关联不作鉴权。闸齐不等于已
部署（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 923/923。

未捕获异常闸（生产闸准备）：`error_guard.py`，CLI
`python3 error_guard.py`（闸关死退出码2）。处理函数抛错只回
通用500 internal_error+请求关联ID，消息/堆栈/路径永不外泄；
协议层错误通用 http_<code> 不回显；计数只记异常类型名。闸齐
不等于已部署（六闸0/6），未部署、sellable=0、charging=false、
真数0/118。verify 931/931。

聚合指标闸（生产闸准备）：`metrics_guard.py`，CLI
`python3 metrics_guard.py`（闸关死退出码2）。/api/metrics 仅
管理员、未登录401；只按闭集路由组/方法/状态类/耗时桶聚合，
原始路径/查询串/邮箱/用户/IP永不作标签。闸齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 939/939。

全局限流闸（生产闸准备）：`rate_guard.py`，CLI
`python3 rate_guard.py`（闸关死退出码2）。单IP每分钟总请求
3000/POST600，健康/就绪探针豁免，超限429+Retry-After不排队；
来源IP不可信转发头忽略，状态只记IP哈希。闸齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 948/948。

响应头一致性闸（生产闸准备）：`header_guard.py`，CLI
`python3 header_guard.py`（闸关死退出码2）。安全头单一正本，
摄像头页变体只差两项、麦克风恒关；Server只报NexusPrime不带
版本指纹；HSTS仅production鉴权模式发、本地http不发。闸齐不
等于已部署（六闸0/6），未部署、sellable=0、charging=false、
真数0/118。verify 957/957。

请求体解析闸（生产闸准备）：`body_guard.py`，CLI
`python3 body_guard.py`（闸关死退出码2）。POST头先验：
Transfer-Encoding非identity、重复Content-Length、非表单
Content-Type具名拒绝；体预读校验UTF-8/字段数/键值上限，
坏体不回显、连接关死。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 969/969。

Host头白名单闸（生产闸准备）：`host_guard.py`，CLI
`python3 host_guard.py`（闸关死退出码2）。Host单值合法且在白
名单内，默认仅回环三名防DNS重绑定，生产名单环境
MEMBER_ADMIN_ALLOWED_HOSTS显式给全名单、通配具名拒绝；重复/
伪造Host具名拒绝不回显，绝对形式目标须与Host一致。闸齐不
等于已部署（六闸0/6），未部署、sellable=0、charging=false、
真数0/118。verify 981/981。

请求目标/查询闸（生产闸准备）：`url_guard.py`，CLI
`python3 url_guard.py`（闸关死退出码2）。目标/查询有界，穿越段、
编码控制/分隔符、片段、重复查询键具名拒绝不回显；审计详情只留
查询键名、邮箱脱敏，原始查询值永不进哈希链。闸齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false、真数0/118。
verify 993/993。

会话守护闸（生产闸准备）：`session_guard.py`，CLI
`python3 session_guard.py`（闸关死退出码2）。会话表有界（默认
64，满员清过期再淘汰最久未用）、绝对过期与空闲超时（默认
1800s）双闸、重复 session cookie 歧义关死、cookie 总长有界、
状态永不回显令牌。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 1004/1004。

HTTPS 协议闸（生产闸准备）：`proto_guard.py`，CLI
`python3 proto_guard.py`（闸关死退出码2）。production 下除
/health、/readyz 探针外 scheme 非 https 以426具名拒绝；
X-Forwarded-Proto 仅可信代理对端才认、不可信伪造忽略、
重复/逗号链/畸形按http fail-closed，local_demo不拦。闸齐
不等于已部署（六闸0/6），未部署、sellable=0、
charging=false，真数0/118。verify 1014/1014。

CSRF 严格来源闸（生产闸准备）：`csrf_guard.py`，CLI
`python3 csrf_guard.py`（闸关死退出码2）。POST 必须带同主机
Origin（或 Referer 同主机兜底），缺席具名拒绝；Sec-Fetch-Site
仅认 same-origin/none，same-site 子域与重复/畸形头关死。
闸齐不等于已部署（六闸0/6），未部署、sellable=0、
charging=false，真数0/118。verify 1026/1026。

Expect 延迟应答闸（生产闸准备）：`expect_guard.py`，CLI
`python3 expect_guard.py`（闸关死退出码2）。Expect 只认单值
100-continue 且仅 POST，合规也只登记待应答——100 Continue
只在 CSRF 与请求体头校验全过后才发，任一闸拒绝直接回最终
错误不发100；不支持/重复/非POST具名417拒绝不回显。闸齐不
等于已部署（六闸0/6），未部署、sellable=0、charging=false、
真数0/118。verify 1036/1036。

请求头总量/单值闸（生产闸准备）：`request_header_guard.py`，CLI
`python3 request_header_guard.py`（闸关死退出码2）。头个数≤64、
单值≤8192字、总量≤16384字，超限431具名拒绝；安全单值头
（X-Forwarded-For/X-Request-Id/Authorization等）重复400具名
拒绝、坏值不回显，Cookie多值仍许。闸齐不等于已部署（六闸
0/6），未部署、sellable=0、charging=false、真数0/118。
verify 1046/1046。

请求方法/无体方法闸（生产闸准备）：`method_guard.py`，CLI
`python3 method_guard.py`（闸关死退出码2）。方法闭集只认
GET/POST，GET必须无体（长度缺席或0、无传输编码），其余
方法405具名带Allow、GET残体400具名拒绝关连接防走私/
去同步，坏值不回显。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 1057/1057。

HTTP 版本闸（生产闸准备）：`version_guard.py`，CLI
`python3 version_guard.py`（闸关死退出码2）。版本闭集只认
精确 HTTP/1.0 与 HTTP/1.1，1.2/1.9/0.9 及大小写/前导零
变体505具名拒绝关连接、坏版本不回显；0.9拒绝也恒带
状态行与响应头，不回裸体。闸齐不等于已部署（六闸0/6），
未部署、sellable=0、charging=false、真数0/118。
verify 1066/1066。

协议升级/Connection 令牌闸（生产闸准备）：`upgrade_guard.py`，CLI
`python3 upgrade_guard.py`（闸关死退出码2）。Upgrade/
HTTP2-Settings/Sec-WebSocket-* 头501具名拒绝，Connection
只认 keep-alive/close 单义令牌，未知/重复/冲突/畸形令牌
400具名拒绝关连接，坏值不回显。闸齐不等于已部署（六闸
0/6），未部署、sellable=0、charging=false、真数0/118。
verify 1075/1075。

请求内容编码闸（生产闸准备）：`encoding_guard.py`，CLI
`python3 encoding_guard.py`（闸关死退出码2）。只认缺席或
单值 identity，gzip/br 等压缩编码415具名拒绝，重复/畸形
400具名拒绝关连接，坏值不回显，防代理解压与应用原样
解析认法不一致。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 1084/1084。

非正典转发头闸（生产闸准备）：`forwarded_guard.py`，CLI
`python3 forwarded_guard.py`（闸关死退出码2）。只认正典
X-Forwarded-For/X-Forwarded-Proto 走可信代理判定，Forwarded/
X-Real-IP/CF-Connecting-IP/True-Client-IP/X-Forwarded-Host 等
非正典转发头400具名拒绝关连接、坏值不回显，防代理与应用
认的来源不一致。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 1093/1093。

请求行语法闸（生产闸准备）：`request_line_guard.py`，CLI
`python3 request_line_guard.py`（闸关死退出码2）。原始请求行
只认精确 METHOD SP TARGET SP VERSION CRLF，单空格、纯
ASCII、无控制字符、≤4096B、与解析三元组逐字一致；多空格/
制表符/裸LF/非ASCII畸形400具名、超长414、坏值不回显，
防代理与应用切词认法不一致去同步。闸齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false，
真数0/118。verify 1103/1103。

未用凭证头闸（生产闸准备）：`authz_header_guard.py`，CLI
`python3 authz_header_guard.py`（闸关死退出码2）。鉴权只认
Cookie 会话，Authorization/Proxy-Authorization 全站无处
消费，一律400具名拒绝关连接、坏值不回显，防代理与应用认
的身份不一致与凭证喷洒。闸齐不等于已部署（六闸0/6），
未部署、sellable=0、charging=false、真数0/118。
verify 1111/1111。

未用条件/范围头闸（生产闸准备）：`conditional_guard.py`，CLI
`python3 conditional_guard.py`（闸关死退出码2）。无ETag/
Last-Modified、no-store、无206/304/412语义，Range/If-*
全站无处消费，一律400具名拒绝关连接、坏值不回显，防
If-Match假保护与代理/缓存语义不一致。闸齐不等于已部署
（六闸0/6），未部署、sellable=0、charging=false，
真数0/118。verify 1119/1119。

未用完整性摘要头闸（生产闸准备）：`integrity_guard.py`，CLI
`python3 integrity_guard.py`（闸关死退出码2）。不算不验任何
请求体/表示摘要，Content-Digest/Repr-Digest/Digest/
Content-MD5 等全站无处消费，一律400具名拒绝关连接、坏值
不回显，防完整性假保护与代理摘要语义不一致。闸齐不等于
已部署（六闸0/6），未部署、sellable=0、charging=false、
真数0/118。verify 1127/1127。

Accept 内容协商闸（生产闸准备）：`accept_guard.py`，CLI
`python3 accept_guard.py`（闸关死退出码2）。29 处 HTML/
JSON 分流由子串匹配改正典解析：exact text/html 优先于
text/*，同特异性冲突 q=0 明拒胜，只有显式 HTML 且 q>0
才回页；缺席、*/*、JSON、畸形一律 JSON 不翻面，坏值
不回显。闸齐不等于已部署（六闸0/6），未部署、
sellable=0、charging=false、真数0/118。verify 1136/1136。

骨架多语言文案目录补完（真缺口）：`skeleton_i18n.py`
12语言×14键=168条真译文，API/预览/页面已接线；只骨架
文案键译完，全界面文案未译完明标。未部署、sellable=0、
charging=false、真数0/118。verify 1136/1136。

- 对话待处理队列：问答/搜索发送登记待处理（幂等可取消，`MEMBER_ADMIN_DIALOGUE_QUEUE_PATH` 给路径则0600落盘），引擎未接线答案恒空，sellable=0、真数0/118。

## 核实观测账（2026-12-28 21:16，骨架缺口3真活非闸件）
- 判定：骨架验收具名缺口3「生产数据源未接」此前天气/徽标/
  图表/星数四槽只有具名空契约、无核实观测入账口，真数据
  日后无处落。本件不接生产源、不抓取、不编数，先建账。
- 扩 `skeleton_topbar.py` 14,386B sha256 `87f3a7a8…`（不新增
  文件、发布清单仍64件）：VerifiedObservationLedger 四类槽位
  weather/badge/chart/star_count，入账必填来源名+来源引用+
  观测时间+值+新鲜TTL（60-604800秒），未来时间/未知种类/
  缺来源具名拒绝；幂等键同键同文回同一 observation_id、
  异文具名冲突；有界1000件；环境
  MEMBER_ADMIN_OBSERVATION_PATH 给路径则0600原子落盘、重启
  恢复、损坏/符号链接具名拒绝，无路径内存样本明标。状态四槽
  无观测具名空、最新观测新鲜标 fresh_verified、过期标
  stale_labelled_with_age_never_fresh 带年龄，永不冒充新鲜。
  production_connected恒False。
- app.py 顶栏页显示四槽状态与入账表单，POST
  /cockpit/skeleton/observation-record 入账，API 带
  observation_ledger 状态，审计只记种类不记值。
- 亲跑 verify 全量 1147/1147 exit=0（1142→1147，新增5项：
  四槽具名空/落盘幂等新鲜/陈旧标注与坏件拒绝/app入账/
  顶栏API状态）。本地实起 PORT=8915：health200、login200。
  app.py 479,628B `7069a568…`；verify.py 327,193B
  `78556940…`。
- 边界：本地样本未部署，观测账齐不等于生产数据源已接/上线，
  生产六闸仍0/6、deploy_allowed恒False，sellable=0、
  charging=false、purchasable=false、price=null，真数
  0/118未翻。生产源真接线、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

- 找回密码待处理落盘（骨架缺口6）：`MEMBER_ADMIN_PASSWORD_RESET_PATH`
  给路径则哈希-only 0600落盘重启恢复、过期清扫、损坏/符号链接具名
  拒绝，写失败已知/未知同结果不泄枚举；无路径内存样本明标。不发
  邮件、不改密码，sellable=0、真数0/118。verify 1152/1152。

- 34面名称多语言目录（骨架缺口4）：`skeleton_i18n.py`
  12语言×34面=408条面名真译文，API/预览/页面已接线；只导航
  面名译完，页面正文文案未译完明标。未部署、sellable=0、
  charging=false、真数0/118。verify 1152/1152。

- 核实观测三区接线（骨架缺口3）：左栏徽标/右栏图表/中心星数
  各读观测账对应槽，无记录具名空、陈旧标年龄，生产源仍未接。
  未部署、sellable=0、charging=false、真数0/118。
  verify 1156/1156。

- 持久层六路备份补齐（骨架缺口6/2/3）：备份与发布预检清单
  三路→六路，补找回/对话队列/观测账，漏一路具名拒绝不静默
  少备。未部署、sellable=0、charging=false、真数0/118。
  verify 1157/1157。

## 2026-12-28 登录页正文多语言（缺口4推进一面）
- skeleton_i18n.py 31,327B sha256 be5a7093…：LOGIN_CATALOGUE
  12语言×9键=108条真译文闭合，横幅硬闸词 sellable=0/
  charging=false 各语言原文保留；login_copy 未知语言具名回退英文。
- app.py /login?lang=xx 真渲染对应语言正文+html lang+12语言切换
  链接，未知语言页上明标 named_fallback_to_default_en 不静默；
  i18n页显示108条与亲看链接。page_bodies_translated=["login"]，
  其余页面正文未译完 full_ui_copy_translated=False 不冒充完整。
- verify 1160/1160 exit=0；本地实起 PORT=8919 health200、
  /login?lang=de 德文标题在。本地样本未部署，生产六闸0/6，
  sellable=0 charging=false purchasable=false price=null，真数0/118。

- 两内部群消息落盘（骨架缺口6）：`MEMBER_ADMIN_GROUP_MESSAGES_PATH`
  给路径则有界1000条/群0600落盘重启恢复、损坏/符号链接具名拒绝、
  写失败回滚；无路径内存样本明标。备份/预检清单六路→七路。
  不接实时、矩阵社交仍OFF_RESERVED，sellable=0、真数0/118。
  verify 1164/1164。

- 隐私同意/导出/删除申请落盘（骨架缺口6）：`MEMBER_ADMIN_PRIVACY_PATH`
  给路径则0600落盘重启恢复、损坏/符号链接具名拒绝、写失败回滚；
  无路径内存样本明标，同意默认关。备份/预检清单七路→八路。
  不接生产导出/删除、sellable=0、真数0/118。verify 1168/1168。

- 找回密码页正文多语言（骨架缺口4第二面）：`skeleton_i18n.py`
  FORGOT_CATALOGUE 12语言×14键=168条真译文闭合，/forgot?lang=xx
  真渲染+12语言切换+未知具名回退，POST 回页保语言；防枚举/
  不发邮件/不改密码口径不变。其余页面正文未译完明标。
  未部署、sellable=0、charging=false、真数0/118。verify 1171/1171。

- 会员注册页正文多语言（骨架缺口4第三面）：`skeleton_i18n.py`
  REGISTER_CATALOGUE 12语言×16键=192条真译文闭合，
  /register?lang=xx 真渲染+12语言切换+未知具名回退，POST 回页
  保语言；一邮箱一账号/不创建正式账号/不发邮件口径不变。其余
  页面正文未译完明标。未部署、sellable=0、charging=false、
  真数0/118。verify 1174/1174。

- 邮箱验证页正文多语言（骨架缺口4第四面）：`skeleton_i18n.py`
  VERIFY_EMAIL_CATALOGUE 12语言×17键=204条真译文闭合，
  /verify-email?lang=xx 真渲染+12语言切换+未知具名回退，验证/
  重发 POST 回页保语言；防枚举/令牌单次/不创建正式账号/不发
  邮件口径不变。其余页面正文未译完明标。未部署、sellable=0、
  charging=false、真数0/118。verify 1177/1177。
- 知识教学页正文多语言（骨架缺口4第五面）：`skeleton_i18n.py`
  TEACHING_CATALOGUE 12语言×15键=180条真译文闭合，
  /teaching?lang=xx 真渲染+12语言切换+未知具名回退，选择表单
  保语言；预留灰显/管理员同灰/融合不单独收费/零假课程口径
  不变，选项数据标签未译明标。其余页面正文未译完明标。未部署、
  sellable=0、charging=false、真数0/118。verify 1180/1180。

- 登录锁定落盘（骨架缺口6）：`formal_auth.py` LoginLockoutStore，
  MEMBER_ADMIN_LOGIN_LOCKOUT_PATH 给路径则哈希键0600落盘重启恢复
  锁定（重启不再清零防爆破），无路径内存样本明标，损坏具名拒绝，
  写失败内存锁定不放行。备份/预检清单八路→九路。未部署、
  sellable=0、charging=false、真数0/118。verify 1184/1184。

## 数据类型页正文多语言（2026-12-28，骨架缺口4第六面真活非闸件）

- 判定：缺口4「全界面文案未译完」此前登录/找回/注册/邮箱验证/
  知识教学五面正文已译真渲染，数据类型页（售卖单位面）正文仍只有
  中文，非中文用户看不懂售卖单位/四档配额/gap灰显口径。本件译第六面。
- skeleton_i18n.py 108,480B `833d97fd…`（不新增文件、发布清单仍64件）：
  DATA_TYPES_CATALOGUE 12语言×19键=**228条真译文**闭合，横幅硬闸词
  `sellable=0/charging=false` 各语言原文保留，正文
  `{rows}/{bridged}/{cards}/{gap}` 占位闭合校验；未知语言具名回退
  英文。payload/preview 带 data_types 目录，`page_bodies_translated`
  六面闭合。数据类型行标签是登记册数据标签，未译明标；gap行标签已译。
- app.py 490,107B `fc72ca01…`：`/data-types?lang=xx` 真渲染对应语言
  正文+html lang+12语言切换链接，未知语言页上明标
  `named_fallback_to_default_en` 不静默；售卖单位=数据类型/链/四档
  配额/gap灰显不可选/价格保留掌舵人口径各语言同义不翻转；i18n页
  显示228条与亲看链接。其余页面正文未译完
  `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1187/1187 exit=0（1184→1187，新增3项实请求：
  法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与预览断言：
  228闭合/每语言19键非空/横幅硬闸词/中法配额文案）。本地实起
  PORT=8934：health200 sellable=0；PORT=8933 login200、未登录
  data-types 302。verify.py 347,637B `e597423a…`。
- 边界：本地样本未部署，数据类型页译完不等于数据供给/售卖已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。数据供给真接线、部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## 会员购买页正文多语言（2026-12-28，骨架缺口4第七面真活非闸件）

- 判定：缺口4「全界面文案未译完」此前六面正文已译真渲染，
  会员购买页（驾驶舱内购买面）正文仍只有中文，非中文用户看不懂
  只在驾驶舱内买/无独立购买页/结账关死口径。本件译第七面。
- skeleton_i18n.py 123,164B `58e2f01b…`（不新增文件、发布清单仍64件）：
  MEMBERSHIP_CATALOGUE 12语言×19键=**228条真译文**闭合，横幅硬闸词
  `sellable=0/charging=false` 各语言原文保留，预览行
  `{from_tier}` 占位闭合校验；未知语言具名回退英文。
  payload/preview 带 membership 目录，`page_bodies_translated`
  七面闭合。档位标签是数据标签，未译明标。
- app.py 491,136B `3bda0e06…`：`/cockpit/membership?lang=xx` 真渲染
  对应语言正文+html lang+12语言切换链接，未知语言页上明标
  `named_fallback_to_default_en` 不静默；表单 hidden lang 保语言；
  只在驾驶舱内买/会员地址不暴露/结账关死/applied=false 不落档不收费
  口径各语言同义不翻转；i18n页显示228条与亲看链接。其余页面正文
  未译完 `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1190/1190 exit=0（1187→1190，新增3项实请求：
  法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与预览断言）。
  首跑1189/1190红因旧断言六面闭集未同步，更新后全绿。本地实起
  PORT=8941：health200、未登录 membership 302。verify.py
  349,192B `2fa10758…`。
- 边界：本地样本未部署，会员购买页译完不等于收费/生产会员已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。部署、生产回读、法律复核与首次收费等掌舵人放行。

## 对话队列取消清原文（2026-12-28，骨架缺口2真活非闸件）

- 判定：对话待处理队列取消只改状态、私密原文永久留落盘文件且
  已取消件无限堆积。本件取消即清原文只留哈希墓碑、旧文件加载
  清扫、墓碑有界1000件，不接引擎不编答案。
- skeleton_input.py 22,219B `9b721f9c…`、app.py 491,186B
  `2efdf8b9…`（不新增文件、发布清单仍64件）；输入页明标取消
  即清私密原文。
- 亲跑 verify 1192/1192 exit=0（1190→1192）；本地实起
  PORT=8943 health200、login200。verify.py 350,621B `00a08863…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 个人中心设置页正文多语言（2026-12-28，骨架缺口4第八面）

- skeleton_i18n.py 139,395B `d16eed5d…`：SETTINGS_CATALOGUE
  12语言×20键=240条真译文闭合，横幅硬闸词各语言原文保留；
  app.py 492,257B `3e4ae583…` `/cockpit/settings?lang=xx`
  真渲染+html lang+12语言切换，未知具名回退，表单保语言，
  BYO-Key 用户层不进总线/只校验即丢弃口径不翻转。
- 亲跑 verify 1195/1195 exit=0（1192→1195）；本地实起
  PORT=8943 health200、未登录 settings 302。verify.py
  351,992B `ea9f9ec4…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 用户数据主权页正文多语言（2026-12-28，骨架缺口4第九面）

- skeleton_i18n.py 157,737B `ab74d9d2…`：PRIVACY_CATALOGUE
  12语言×16键=192条真译文闭合，横幅硬闸词各语言原文保留；
  app.py 493,249B `56103c31…` `/cockpit/privacy?lang=xx`
  真渲染+html lang+12语言切换，未知具名回退，表单保语言，
  同意默认关/去标识聚合/导出删除只登记口径不翻转。
- 亲跑 verify 1198/1198 exit=0（1195→1198）；本地实起
  PORT=8945 health200、未登录 privacy 401。verify.py
  353,529B `2c3adbf9…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 邮箱验证限流落盘（2026-12-28，骨架缺口6）

- email_verification.py 8,973B `82fd3276…`：尝试计数哈希键
  0600落盘（`MEMBER_ADMIN_EMAIL_VERIFICATION_ATTEMPTS_PATH`）、
  重启恢复限流、损坏/符号链接具名、写失败内存限流不放行，
  无路径内存样本明标；备份/预检清单九路→十路。
- 亲跑 verify 1202/1202 exit=0（1198→1202）；本地实起
  PORT=8947 坏令牌200×10→429，重启8948仍429，文件600。
  verify.py 356,146B `0edab0bb…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 安全合规案件落盘（2026-12-28，骨架缺口6）

- app.py 497,727B `27dc9b58…` 内 SafetyCaseStore：案件登记
  有界1000件0600落盘（`MEMBER_ADMIN_SAFETY_CASES_PATH`）、
  重启恢复、损坏/符号链接具名、写失败回滚，无路径内存样本
  明标；备份/预检清单十路→十一路。处置/封禁/申诉裁决恒关死。
- 亲跑 verify 1206/1206 exit=0（1202→1206）；本地登记后
  重启恢复、文件600，实起 PORT=8949 health200、login200。
  verify.py 358,141B `d87c78a0…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 21面草稿登记落盘（2026-12-28，骨架缺口6）

- app.py 503,717B `21478848…` 内 DraftCollectionsStore：
  21面草稿登记统一有界1000件/集合0600落盘
  （`MEMBER_ADMIN_DRAFT_COLLECTIONS_PATH`）、重启恢复、
  损坏/符号链接具名、写失败回滚，无路径内存样本明标；
  备份/预检清单十一路→十二路。各面已执行口径不变。
- 亲跑 verify 1210/1210 exit=0（1206→1210）；实起 PORT=8951
  health200、login200，带路径拟单后重启恢复、文件600。
  verify.py 360,514B `17ca4137…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 注册+找回限流落盘（2026-12-28，骨架缺口6）

- registration.py 15,836B `b46e31bf…`、password_reset.py
  12,265B `71289761…`：两处尝试计数哈希键同既有0600文件
  落盘、重启恢复限流、旧文件兼容、损坏/符号链接具名、
  写失败内存限流不放行，来源明文不落盘；备份/预检仍十二路。
- 亲跑 verify 1214/1214 exit=0（1210→1214）；实起 PORT=8953
  health200、login200。verify.py 362,696B `cbc51248…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 安全合规页正文多语言（2026-12-28，骨架缺口4第十面）

- skeleton_i18n.py 179,412B `8f4b4f46…`：SAFETY_CATALOGUE
  12语言×21键=252条真译文闭合，横幅硬闸词各语言原文保留；
  app.py 504,969B `518dc4ee…` `/cockpit/safety?lang=xx`
  真渲染+html lang+12语言切换，未知具名回退，表单保语言、
  POST 回页保语言，梯队/案件数据标签未译明标，一邮箱一
  账号/不养号/不接微信/申诉人工复核/数据主权/第三方AI
  受限口径不翻转，处置/封禁/申诉裁决/部署关死。
- 亲跑 verify 1217/1217 exit=0（1214→1217）；本地实起
  PORT=8955 health200、login200、未登录 safety 401。
  verify.py 364,351B `5ca0e2e5…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 两内部群页正文多语言（2026-12-28，骨架缺口4第十一面）

- skeleton_i18n.py 193,078B `b38954ac…`：GROUPS_CATALOGUE
  12语言×15键=180条真译文闭合，横幅硬闸词各语言原文保留；
  app.py 506,322B `07d2ed05…` `/cockpit/groups?lang=xx`
  真渲染+html lang+12语言切换（保 mode），未知具名回退，
  表单保语言保模式、POST 回页保语言，群/成员/消息数据标签
  未译明标，掌舵人可见可发/两兄弟同在/矩阵 OFF_RESERVED
  分开/非实时口径不翻转。
- 亲跑 verify 1220/1220 exit=0（1217→1220）；本地实起
  8956 health200、groups?lang=de 200。verify.py 365,970B
  `b8bfcb63…`。
- 边界：本地样本未部署，生产六闸0/6，`sellable=0、
  charging=false、purchasable=false、price=null`，真数0/118未翻。

## 对话队列主人绑定（2026-12-28，骨架缺口2）
- 判定：队列此前无主人绑定，幂等全局、取消只认 id，多用户
  会串件/取消他人私密待处理。本件补主人隔离，不接引擎。
- `skeleton_input.py`：行内只存 owner_sha256，幂等按主人
  隔离，跨主人取消回 not_found 不泄存在，旧无主行兼容具名
  计数；app 以会话用户为主人。verify 1223/1223 exit=0，
  本地实起 8961 health200、login200。
- 边界：本地样本未部署，生产六闸0/6，sellable=0、
  charging=false、purchasable=false、price=null，真数0/118未翻。

## 对话队列待处理过期清扫（2026-12-28，骨架缺口2）
- 判定：待处理私密原文此前无保留期限，引擎未接可无限期存。
  本件补过期，不接引擎、不编答案。
- `skeleton_input.py` 27,092B `64a97812…`：TTL 7天，加载/
  入队/取消/状态清扫过期转 expired 清原文只留哈希墓碑，
  墓碑有界1000件，写失败回滚具名，过期取消/同键重发回
  duplicate expired；app 输入页明标已过期数与7天口径。
  verify 1226/1226 exit=0，本地实起 8963 health200、login200。
- 边界：本地样本未部署，生产六闸0/6，sellable=0、
  charging=false、purchasable=false、price=null，真数0/118未翻。

- 核实观测账满淘汰陈旧行（2026-12-28，缺口3）：账满1000件淘汰陈旧非最新行保每类最新，全新鲜满具名拒绝，本地未部署 sellable=0 真数0/118，verify 1228/1228。

- 对话队列每主人配额（2026-12-28）：待处理上限100件/主人，超额具名拒绝 dialogue_owner_queue_full，他人不受影响，取消释放名额；引擎未接线 answer 恒 None，sellable=0 真数0/118。

- 顶栏天气槽接核实观测账（2026-12-28，缺口3）：天气只认
  入账核实观测，无入账具名空、陈旧标年龄，顶栏页真渲染
  状态/值/来源/年龄；生产天气源未接，sellable=0 真数0/118，
  verify 1234/1234。

## 顶栏时钟真读数（2026-12-28，骨架缺口3同区）

- 判定：顶栏时钟槽此前只有时区名、没有真时间，时钟槽是
  空壳。本件补真读数，不猜时区、不接生产。
- skeleton_topbar.py 17,234B `2438061d…`（不新增文件、发布
  清单仍64件）：clock_reading 以本地系统钟 epoch 按具名时区
  换算（iso/display/utc_offset），payload 带8时区全读数+
  clock_epoch，timezone_guessed 恒 False；preview 按所选
  时区给单读数，未知时区仍具名拒绝。
- app.py 508,129B `7cc09720…`：顶栏页真渲染上海/UTC 时钟
  读数与 epoch，明标本地系统钟具名时区不猜。
- 亲跑 verify 全量 1237/1237 exit=0（1234→1237，新增3项：
  8时区读数上海+0800 epoch近现在/预览东京+0900/页面真渲染）。
  本地实起 PORT=8971：health200 sellable=0、login200。
  verify.py 373,977B `21b0c11c…`。
- 边界：本地样本未部署，时钟真读数不等于生产已接/上线，
  生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
  charging=false、purchasable=false、price=null，真数0/118
  未翻。部署、生产回读、法律复核与首次收费等掌舵人放行。

## 线图页正文多语言（2026-12-28，骨架缺口4第十二面）

- 判定：缺口4此前十一面正文已译真渲染，线图两类页正文仍
  只有中文，非中文用户看不懂两类自选十二图、判定色+来源
  新鲜度、用户钥匙用户层不进总线、只查看不交易托管口径。
  本件译第十二面，不接生产数据源、不开通交易托管。
- skeleton_i18n.py 207,762B `be1849e1…`（不新增文件、发布
  清单仍64件）：CHARTS_CATALOGUE 12语言×16键=192条真译文
  闭合，横幅硬闸词 sellable=0/charging=false 各语言原文
  保留，{pref} 占位闭合校验；未知语言具名回退英文。
  payload/preview 带 charts 目录，page_bodies_translated
  十二面闭合，i18n 闭合同步纳入。
- app.py 509,207B `2644106c…`：/cockpit/charts?lang=xx 真
  渲染对应语言正文+html lang+12语言切换链接（图型链接保
  语言），未知语言页上明标 named_fallback_to_default_en
  不静默；偏好/自添加源两表单 hidden ui_lang、POST 回页
  保语言（校验后重定向）；类别/数据集/图型/来源数据标签
  未译明标；两类自选/判定色来源新鲜度/钥匙用户层/只查看
  不交易托管口径各语言同义不翻转；i18n页显示192条与亲看
  链接。其余页面正文未译完 full_ui_copy_translated=False，
  不冒充完整。
- 亲跑 verify 全量 1240/1240 exit=0（1237→1240，新增3项
  实请求：法语真渲染/未知具名回退/中文渲染；强化 i18n
  闭合断言：192闭合/每语言16键非空/横幅硬闸词/中法保存
  文案/十二面清单）。verify.py 375,489B `dcce4967…`。
  本地实起 PORT=8973：health200 sellable=0、login200。
- 边界：本地样本未部署，线图页译完不等于生产数据源已接/
  交易托管开通/上线，生产六闸仍0/6、deploy_allowed 恒
  False，sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产接线、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 对话队列主人待处理清单（2026-12-28）

底部输入页新增「我的待处理」清单：只列会话用户自己的
pending 件、只显元数据不回显私密原文，逐件可取消并清
原文；他人件与旧无主行不列。引擎未接线、答案恒空，
sellable=0、真数0/118，本地样本未部署。

核实观测撤回（2026-12-28）：顶栏页可撤回错误观测（带原因留墓碑、槽位回退上一件或具名空、同幂等键不复活），本地记账不接生产，sellable=0真数0/118。

## 群消息幂等（骨架缺口6，2026-12-28）
- 判定：两内部群消息此前无幂等键/消息ID/时间，网络重试或重复
  提交会重复落账，事后无法区分真发两条还是重试一条。本件只补
  幂等，不接实时、不开通矩阵社交。
- app.py 513,705B `22c59d8a…`（不新增文件、发布清单仍64件）：
  post 带 idempotency_key，同群同键同文回 duplicate 不重复落账，
  同键异文具名 `group_message_idempotency_conflict`，只存键
  sha256 哈希不存原键；新行带 message_id/created_at，旧四键
  文件兼容加载；表单每渲染生成隐藏幂等键，坏键具名
  `invalid_idempotency_key`。
- 亲跑 verify 全量 1249/1249 exit=0（1246→1249，新增3项：
  重试去重重启仍去重无原键落盘/冲突坏键具名/旧文件兼容）。
  本地实起 PORT=8981：health200 sellable=0、login200。
  verify.py 380,447B `11fcd1e0…`。
- 边界：本地样本未部署，幂等不等于实时群聊已接/上线，
  realtime 恒 False、matrix OFF_RESERVED，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。实时接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

- 数据类型链状态（2026-12-28补）：19行逐行chain stages_done/blocked_at，桥接10行停bus_gw_production_not_connected、gap9行停bridge_missing_gap_row，supply_ready_rows=0，页真渲染blocked_at；sellable=0真数0/118未翻，生产总线未接不冒充供给。

## 对话队列领取租约（骨架缺口2，2026-12-28）
- 判定：对话待处理队列此前只有 pending 态，引擎接线时多工人
  会重复处理同一件、工人死了件会被占死、无重试上限会无限
  循环。本件只补领取生命周期，不接引擎、不编答案。
- skeleton_input.py 40,331B `84be04a0…`（不新增文件、发布
  清单仍64件）：claim_next 单工人领取租约120秒、只存令牌
  sha256 哈希不存原令牌、错令牌具名 dialogue_claim_not_found
  不泄存在；租约过期回 pending（尝试已消耗）、release_claim
  主动释放、fail_claim 具名原因闭集；尝试上限3次，耗尽转
  failed 清私密原文只留哈希墓碑（墓碑有界1000件）；主人配额
  与全局上限计 pending+claimed，主人清单显 claimed 态与
  attempts；旧文件无领取字段兼容加载，损坏具名拒绝，写失败
  回滚。app.py 514,780B `6408d27b…` 底部输入页明标领取口径。
- 亲跑 verify 全量 1254/1254 exit=0（1251→1254，新增3项：
  单工人领取错令牌具名/租约过期回待处理/尝试上限failed清
  原文）。verify.py 382,774B `5e8a45d2…`。落盘重启 claimed
  恢复、原令牌不落盘、文件0600、重启后可释放。本地实起
  PORT=8983：health200 sellable=0、login200。
- 边界：本地样本未部署，领取租约不等于对话引擎已接线/上线，
  answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。引擎真接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

- 媒体页正文多语言（2026-12-28）：/cockpit/media?lang=xx 12语言×15键=180条真渲染，未知具名回退英文，三表单保语言；地图本地标记、语音文本不开麦、通话OFF_RESERVED、钥匙用户层口径不翻转；本地样本未部署 sellable=0 真数0/118。

## 数据类型gap行实名同步（骨架缺口3，2026-12-28）
- 判定：数据类型19行中9行gap此前匿名gap_1..9，掌舵人看不出缺的是哪类数据、权威源是谁、哪行许可停门；登记册正本已有实名。本件只同步实名，不垫卡数、不接生产总线。
- app.py 518,102B `f3de15e0…`（不新增文件、发布清单仍64件）：9行gap照 second-brain `src/lib/data-category-registry-core.ts` 实名 ai_compute/sovereign_credit/wealth_migration/livability/happiness/freedom/military_spending/innovation_patents/cross_border_finance_debt，带seq/中文名/权威源/coverage/license_blocked，freedom带us_perspective标签；卡数恒0、灰显不可选。military_spending(SIPRI) chain blocked_at=license_blocked，blockers=[license_blocked, bridge_missing_gap_row]；其余8行bridge_missing_gap_row；桥接10行仍停bus_gw_production_not_connected。payload带registry_named_rows=19、anonymous_gap_rows=0、registry_source指针，chain_blocked动态计数10/8/1闭合19。数据类型页真渲染实名+权威源+coverage。
- 亲跑verify 1260/1260 exit=0（1257→1260，新增3项：gap实名闭合/许可停门具名/gap实名不可选；强化页渲染与链计数断言）。verify.py 385,600B `56025212…`。本地实起PORT=8987 health200 sellable=0、login200。
- 边界：本地样本未部署，实名同步不等于gap行已有数据源/桥接/供给，supply_ready_rows=0、三锁0/19、生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。补源/桥接/生产总线/部署/法律复核与首次收费等掌舵人放行。

- 2026-12-28 数据类型用户选择落盘（链尾 user_choice，骨架缺口3/会员判定）：此前 validate_selection 只校验不保存，用户按等级选的类型重启即丢。app.py 内 DataSelectionStore（不新增文件、发布清单仍64件）：环境 MEMBER_ADMIN_DATA_SELECTION_PATH 给路径则主人只存 sha256 哈希、0600原子落盘、重启恢复、损坏/符号链接具名拒绝、写失败回滚，无路径内存样本明标；保存按当前等级校验（超配额/gap/未知/重复具名拒绝），读取按当前等级复验，降档超配额具名 selection_over_current_quota 不静默截断、记录保留；POST /data-types/select 以会话用户为主人、等级取当前档，数据类型页明标 selection_store 状态，payload 带 selection_store。备份/预检十二路→十三路（+data_selection），漏一路具名拒绝。verify 1266/1266 exit=0（新增6项：落盘主人哈希重启恢复/降档具名不截断/保存具名拒绝/损坏符号链接/端点保存/页明标；强化预检十三路与备份十三路断言），本地实起 PORT=8981 health200 sellable=0、login200。边界：本地样本未部署，选择落盘不等于生产总线已接/供给就绪/上线，supply_ready恒False，生产六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

- 2026-12-28 知识教学权限防冒充（会员判定，骨架缺口3/5）：此前 teaching_payload 认请求参数 tier/selected，用户自报 ?tier=advanced&selected=education 即可冒充高级深选判定。app.py 526,195B `1025ccfc…`（不新增文件、发布清单仍64件）：档位只认会话用户 session_tier、选择只认已存 DataSelectionStore（无存档回样本选择明标 selection_source，超配额存档具名不放行），请求 tier/selected 具名忽略 request_tier_ignored/request_selected_ignored；教学页删档位下拉、明标 session_tier/selection_source。verify 1269/1269 exit=0（1266→1269，新增3项：自报高级被挡回 headline_only/会话档位胜请求/页无档位下拉），verify.py 389,039B `e82667ab…`，登记后复跑见下。本地实起 PORT=8991 health200 sellable=0、login200。边界：本地样本未部署，防冒充不等于教学开通/供给就绪/上线，栏目仍 OFF_RESERVED 管理员同灰、lit_cells=0，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。教学开通、生产总线、部署、法律复核与首次收费等掌舵人放行。

- 动态皮肤锁屏页正文多语言（2026-12-28）：/cockpit/appearance?lang=xx 12语言×18键=216条真渲染，未知具名回退英文，三表单保语言；中心大脑永不换、玻璃/光/旋转/星点用户可调、锁屏可见每日解锁提醒、管理员超集同路口径不翻转，皮肤数据标签未译明标；本地样本未部署 sellable=0 真数0/118。

- 2026-12-28 对话队列完成回写：工人凭领取令牌回写答案清问题原文，主人清单读自己答案，确认清答案，未确认7天过期清；引擎仍未接线不编答案，本地未部署 sellable=0 真数0/118，verify 1276/1276。

- 2026-12-28 知识教学三维选择落盘：国家×年级×科目主人哈希0600、重启恢复、无查询恢复已存、显式查询胜已存、未知具名拒绝，POST /teaching/select；备份/预检十四路。栏目仍OFF_RESERVED、lit_cells=0、supply_ready=False、sellable=0、真数0/118，verify 1282/1282。

- 2026-12-28 未验证注册过期清扫：7天未验证删记录释放邮箱清密码/令牌哈希，已验证待放行保留，过期重发不复活，写失败回滚具名；payload明标pending_ttl_seconds/expired_total。本地未部署 sellable=0 真数0/118，verify 1285/1285。

- 2026-12-28 群消息分页：/api/cockpit/groups?group=dev&limit=50&before=<seq> 最新页+游标翻旧，坏参数具名；本地样本未部署 sellable=0 真数0/118。

- 2026-12-28 我的会话清单+撤销其它会话：设置页列本人全部登录（只显哈希引用、令牌不回显），逐处撤销/一键踢其它保当前，他人引用具名不泄存在；本地未部署 sellable=0 真数0/118，verify 1296/1296。

- 2026-12-28 安全案件撤回：误登记案件凭闭集原因撤回，清标题只留哈希墓碑、释放标题可重登记，已撤回/未知/坏原因具名，payload只列pending带withdrawn_total，POST /cockpit/safety/cases/withdraw；处置/封禁/申诉裁决仍关死，本地未部署 sellable=0 真数0/118，verify 1300/1300。

- 2026-12-28 两内部群消息本人撤回：发送者本人可撤回清原文留哈希墓碑，他人/已撤回/未知具名，同幂等键重发不复活，群页占位+撤回按钮，POST /cockpit/groups/{id}/messages/withdraw；实时仍未接、矩阵OFF_RESERVED，本地未部署 sellable=0 真数0/118，verify 1302/1302。
- 2026-12-28 隐私数据导出包本地生成（骨架缺口6）：本人 POST /cockpit/privacy/export-package 真生成 local_sample JSON 包（账号样本/同意/数据类型选择/教学三维/群消息本人条数元数据/对话队列本人元数据六段闭合、content_sha256 可复算），不含密码/令牌/BYO-Key/他人原文，他人/未知具名 privacy_export_not_own 不泄存在，审计只记结果；production_export=False、sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署，verify 1307/1307。

隐私本地删除执行已补（2026-12-28补：须先登记+DELETE_MY_DATA再确认，只删本人数据类型/教学选择/对话队列/群消息原文/同意导出登记，他人保留，local_deleted墓碑幂等，production_deleted=False生产删除未接不冒充）。

## 2026-12-28 矩阵社交页正文多语言（骨架缺口4第十五面）
判定：缺口4此前十四面正文已译真渲染，矩阵社交页正文仍只有中文，非中文用户看不懂OFF_RESERVED管理员同灰、默认关闭、自家大脑优先默认私密、自带Key用户层不进总线、第三方标身份受限可审计可移除口径。本件译第十五面，不开通矩阵社交。
- skeleton_i18n.py 244,804B sha256 d651ad6d…（不新增文件、发布清单仍64件）：MATRIX_CATALOGUE 12语言×13键=156条真译文闭合，横幅硬闸词 sellable=0/charging=false 各语言原文保留，{blockers}/OFF_RESERVED闭合校验；未知语言具名回退英文。payload/preview带matrix目录，page_bodies_translated十五面闭合。
- app.py 565,639B sha256 9bb0944d…：/cockpit/matrix?lang=xx 真渲染对应语言正文+html lang+12语言切换链接，未知语言页上明标 named_fallback_to_default_en 不静默；开通按钮仍disabled，圈数据标签未译明标；OFF_RESERVED/默认关/自家大脑优先/钥匙用户层口径各语言同义不翻转；i18n页显示156条与亲看链接。其余页面正文未译完 full_ui_copy_translated=False，不冒充完整。
- verify.py 415,775B sha256 1c5c7f70… 亲跑 1314/1314 exit=0（新增3项实请求：法语真渲染/未知具名回退/中文渲染；强化闭合断言156条/占位/十五面清单）。本地实起PORT=9001 health200、login200。
边界：本地样本未部署，矩阵页译完不等于矩阵社交开通/上线，OFF_RESERVED管理员同灰，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员用户列表分页+排序（骨架缺口6）
判定：会员用户列表此前 overview 默认 limit=100 静默截断、页/API 无分页入口看不全用户，API 缺 status 筛选与页不一致，且无法按存储用量找大户。本件只补本地样本列表面，不接生产实时数据、不改档不收费。
- app.py 568,983B sha256 e1999dad…（不新增文件、发布清单仍64件）：users_list_data 页/API 同口径，limit 默认50（1-200）/offset>=0 分页，返回 returned_count/has_more/next_offset 不静默截断；sort 闭集 created/email/tier/storage_desc；status 筛选 API 与页一致；坏 limit/offset/sort/query 具名 invalid_* 回400。用户列表页加排序/每页数选择与上一页/下一页链接（保 q/tier/status/sort/limit），明标共N人·本页M人·offset·sort。
- verify.py 417,736B sha256 a4b8eb3b… 亲跑 1319/1319 exit=0（1314→1319，新增5项：分页三页闭合5人不重不漏/存储用量降序大户在前/API status筛选一致/坏参数具名400/页翻页链接保排序）。本地实起 PORT=9011 health200 sellable=0、login200。
边界：本地样本未部署，分页排序不等于生产实时用户列表已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产回读、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 会员详情已选数据类型接已存选择（骨架缺口6）
判定：详情页/API此前只显样本选择，用户保存后管理员看不到链尾。本件补接线，不接生产总线。
- app.py 570,902B sha256 795fd43c…：user_selection_view 已存胜样本明标 source=saved_selection/sample_selection，降档超配额具名 selection_over_current_quota 不截断，supply_ready恒False；详情页标签随来源变，/api/users/{id} 带 data_selection。
- verify.py 419,322B b97207b4… 亲跑 1324/1324 exit=0（新增5项）。本地实起 PORT=9013 health200 sellable=0、login200。
边界：本地样本未部署，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

- 管理员审计日志已补筛选+分页+JSON API（2026-12-28补：/audit?event=&actor=&limit=&offset= 精确筛选分页最新在前、/api/audit 管理员专属、坏参数具名400），本地样本未部署，sellable=0、真数0/118。

## 2026-12-28 管理员审计链即时复验（骨架缺口6）
判定：审计链此前只加载时验，启动后篡改无即时复验。本件补只读复验，不接生产。
- audit_chain.py 7,293B sha256 b1ee7857…：verify_now() 全链重算 seq/prev_hash/ts/hash，落盘时另重读文件要求与内存逐件一致（file_matches_memory），篡改具名 audit_chain_hash_mismatch/audit_chain_file_memory_mismatch 等不抛错隐藏；app.py 574,490B 1f1a4165… 审计页/API 带 chain_verify_now 明标 verified/checked/error（不新增文件、发布清单仍64件）。
- verify.py 422,049B 36e8e4ff… 亲跑 1334/1334 exit=0（1329→1334，新增5项：API干净链复验/页明标/落盘文件内存一致0600/内存篡改具名/落盘篡改具名），登记后复跑仍全绿。本地实起 PORT=9021 health200 sellable=0、login200。
边界：本地样本未部署，即时复验不等于生产审计已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产回读、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 会员购买预览防冒充（会员判定，骨架缺口6）
判定：购买预览此前认请求参数 from 为起始档，用户自报 ?from=free 即可冒充免费档算差价，判定不在会员系统。本件只补防冒充，不改档不收费。
- app.py 574,840B sha256 127e8277…（不新增文件、发布清单仍64件）：membership_shop_payload 起始档只认会话用户 session_tier，请求自报 from 具名忽略（request_from_ignored），目标档 to 只是预览选择；购买页删起始档下拉、明标 session_tier/request_from_ignored，页/API 路由传会话用户。applied恒False、结账仍403关死。
- verify.py 423,048B bb5a4536… 亲跑 1337/1337 exit=0（1334→1337，新增3项：会话档胜请求自报/无会话回free具名/页无起始档下拉明标会话档；强化旧预览断言为会话档差价）。本地实起 PORT=9023 health200 sellable=0、login200。
边界：本地样本未部署，防冒充不等于购买开通/收费/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 个人中心设置按主人隔离（骨架缺口6）
判定：个人中心此前恒显管理员样本，语言/称呼/BYO 配置态全局一份会串户。本件只补主人隔离，不接正式鉴权。
- app.py 576,558B sha256 a12655f5…（不新增文件、发布清单仍64件）：USER_SETTINGS 按 user_id 隔离，SETTINGS 为管理员样本别名（偏好落盘只存管理员样本）；settings_payload 只显会话本人行，未知用户具名 settings_user_not_found 不冒充；update_settings/configure_byo_key 带 user_id、路由传会话用户，BYO 钥匙仍只校验即丢弃。
- verify.py 424,238B 834f99d2… 亲跑 1341/1341 exit=0（1337→1341，新增4项）。本地实起 PORT=9031 health200 sellable=0、login200。
边界：本地样本未部署，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 个人设置按主人落盘（骨架缺口6）
判定：个人设置刚按主人隔离，但偏好落盘只存管理员样本，非管理员语言/称呼重启即丢；隐私导出包账号段也仍取管理员全局设置。本件只补按主人落盘与导出取本人，不接正式鉴权。
- app.py 578,330B sha256 fd65ba16…、state_store.py 5,953B 56e4b922…（不新增文件、发布清单仍64件）：偏好快照加 user_settings 段，主人只存 sha256 哈希→语言/称呼，原始 user_id/BYO钥匙/会话不落盘；恢复条目首次触碰才物化，未触碰条目保存其它偏好时原样重发不被抹掉；旧 settings 段兼容管理员样本；坏主人哈希/密钥类键具名拒绝、条目有界1000、未知语言/坏称呼加载具名拒绝。隐私导出账号段改取本人设置。
- verify.py 427,019B 9648e795… 亲跑 1346/1346 exit=0（1341→1346，新增5项：非管理员落盘哈希only0600无原始ID/重启恢复且先存其它偏好不抹掉/二次重启仍在/坏主人具名/密钥键具名）。本地实起 PORT=9041 health200 sellable=0、login200。
边界：本地样本未部署，按主人落盘不等于正式鉴权已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 会话哈希落盘（骨架缺口6）
判定：会话表此前只在内存且以令牌原文为键，重启全员掉线、令牌原文驻内存。本件只补哈希落盘，不接正式鉴权。
- session_guard.py 15,587B sha256 193c70a1…、app.py 578,410B 54702e4e…（不新增文件、发布清单仍64件）：会话表改以令牌 sha256 哈希为键，环境 MEMBER_ADMIN_SESSIONS_PATH 给路径则0600原子落盘、重启恢复登录态、损坏/符号链接具名拒绝、写失败内存会话照常具名标记，无路径内存样本明标；令牌原文永不落盘/回显，last_seen 落盘节流60秒、重启后空闲超时按落盘值保守判定只早过期不晚过期；撤销/过期/淘汰同步落盘，重启后已撤销仍失效。备份与发布预检清单十四路→十五路（+sessions，persistence_backup.py 10,107B c61301dc…、release_preflight.py 4,603B e585a6a3…），漏一路具名拒绝。
- verify.py 428,858B f22f213c… 亲跑 1349/1349 exit=0（1346→1349，新增3项：落盘重启恢复哈希only0600令牌不入文件/撤销落盘重启仍失效内存明标/损坏符号链接具名；强化预检十五路与备份十五路断言）。本地实起 PORT=8991 health200、login200。
边界：本地样本未部署，会话落盘不等于正式鉴权已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 隐私本地删除补漏个人设置+本人会话（骨架缺口6）
判定：隐私本地删除此前只删数据类型/教学选择/对话队列/群消息原文，个人设置（语言/称呼已按主人落盘、BYO配置态）与本人全部会话（已哈希落盘）删后仍留，删除不闭合。本件只补漏删，不接生产删除。
- app.py 580,162B sha256 f30d913d…（不新增文件、发布清单仍64件）：delete_own_settings 清本人语言/称呼/BYO配置态与未物化恢复条目并落盘、写失败回滚具名 settings_delete_write_failed_held，他人设置保留；privacy_delete_execute 接入 settings+sessions 两路，counts 带 settings_removed/sessions_revoked，页明标含个人设置与本人全部会话、删后须重新登录。session_guard.py 16,234B 6ad95eca… 新增 revoke_all_own 撤销本人全部会话含当前、他人保留、落盘同步。
- verify.py 429,693B ea763a52… 亲跑 1351/1351 exit=0（1349→1351，新增2项：旧会话含当前401失效/重新登录成功；强化删除断言 settings_removed=1、sessions_revoked>=2、设置回默认、他人会话保留）。首跑曾1350/1351一FAIL，复跑全绿。本地实起 PORT=9051 health200 sellable=0、login200。
边界：本地样本未部署，补漏删不等于生产删除已接/上线，production_deleted恒False，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产删除、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 通话预留页正文多语言（2026-12-28，骨架缺口4第十六面）

判定：缺口4此前十五面正文已译真渲染，通话预留页正文仍只有中文，
非中文用户看不懂 OFF_RESERVED 管理员同灰、四闸0/4、不置备、
LiveKit媒体器官、2分钟轮询不冒充真实时口径。本件译第十六面，
不开通通话、不拨号不置备。

- `skeleton_i18n.py` CALL_CATALOGUE 12语言×21键=252条真译文闭合，
  横幅硬闸词 `sellable=0/charging=false` 各语言原文保留，
  `{blockers}`/OFF_RESERVED 闭合校验；未知语言具名回退英文。
  payload/preview 带 call 目录，`page_bodies_translated` 十六面闭合，
  i18n 闭合同步纳入 call（并补 matrix 入闭合）。
- `app.py`：`/cockpit/call?lang=xx` 真渲染对应语言正文+html lang+
  12语言切换链接，未知语言页上明标 `named_fallback_to_default_en`
  不静默；计划表单 hidden ui_lang、POST 回页保语言；开通按钮仍
  disabled，面/闸/计划数据标签未译明标；OFF_RESERVED/四闸0/4/
  不置备/媒体不进D1大脑/不冒充真实时口径各语言同义不翻转；
  i18n页显示252条与亲看链接。其余页面正文未译完
  `full_ui_copy_translated=False`，不冒充完整。不新增文件、
  发布清单仍64件。
- 亲跑 `verify.py` 1354/1354 exit=0（新增3项实请求：法语真渲染/
  未知具名回退/中文渲染；强化闭合断言252条/占位/十六面清单），
  登记后复跑仍全绿。本地实起 PORT=9045：health200 sellable=0、
  login200。
- 边界：本地样本未部署，通话页译完不等于通话开通/上线，
  OFF_RESERVED 管理员同灰、四闸0/4，生产六闸仍0/6、
  `deploy_allowed`恒False，`sellable=0、charging=false、
  purchasable=false、price=null`，真数0/118未翻。
- 2026-12-28 隐私导出包补本人会话段（骨架缺口6）：导出六段→七段（+sessions_own，只哈希引用+时刻、令牌永不入包、他人会话不入、撤销后不列），与本地删除含会话口径对齐；production_export=False、sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署，verify 1356/1356。
- 2026-12-28 公开页待处理清单隐私（骨架缺口6）：/register、/forgot、/verify-email 公开页不再枚举待处理邮箱（pending_list_admin_only具名、总数不显），管理员驾驶舱页/API保留全量；verify 1362/1362，sellable=0、charging=false、真数0/118、生产六闸0/6，本地未部署。
- 2026-12-28 21面草稿登记统一撤回（骨架缺口6）：误登记此前无撤回、标题被 duplicate 检查永久占位；DraftCollectionsStore.withdraw 按 title/name 精确匹配一件移除，未知集合/空身份/未找到/多件同名具名拒绝不误删，撤回落盘0600写失败回滚，标题释放可重登记；POST /cockpit/drafts/withdraw 管理员专属未登录401、审计只记集合与结果。verify 1368/1368，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署。
- 2026-12-28 隐私本地删除补漏待处理注册/找回记录（骨架缺口6）：本人邮箱待处理注册/找回记录此前删后仍留哈希；registration/password_reset 各加 purge_email 落盘0600写失败回滚具名、他人保留，privacy_delete_execute 接入 counts 明标、隐私页明标。verify 1370/1370，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署。

- 隐私按主人隔离（2026-12-28）：每位已知用户自己的同意/导出/删除登记，管理员兼容旧店，非管理员派生哈希文件0600或内存明标，未知具名不回退管理员，非管理员导出群段具名空；verify 1374/1374，本地样本 sellable=0 真数0/118。
- 会员详情知识教学三维已存选择（2026-12-28，骨架缺口6）：详情页/API 显已存国家×年级×科目（source=saved_teaching_selection、complete标记、state=OFF_RESERVED、supply_ready=False、lit_cells=0），无已存具名空不编样本；verify 1379/1379，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署。
- 会员用户列表 CSV 导出（2026-12-28，骨架缺口6）：GET /users/export.csv 管理员专属，筛选/排序与列表同口径导出筛选后全部行，列含 sample_data/deployed/sellable/charging 明标、无密码/令牌，公式注入前缀防护，审计只记计数；verify 1385/1385，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署。
- 会员存储配额占比与临界状态（2026-12-28，骨架缺口6）：列表/详情/API/CSV 同口径显 percent/remaining/state（ok/near_quota/at_quota/over_quota/unlimited，无效具名），storage_summary 按筛选后全部行汇总不被分页截断；verify 1391/1391，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署。

- 会员详情隐私状态（2026-12-28，骨架缺口6）：详情页/API
  `privacy_status` 只显本人同意/导出/删除登记元数据
  （计数与状态），admin_reads_raw_data=False、
  production_export/production_deleted 恒 False，未知用户
  privacy_user_not_found 具名。verify 1395/1395。
- 会员期限/违规可视化（2026-12-28，骨架缺口6）：列表/详情/
  API/CSV 同口径 membership_term，状态闭集 not_opened/
  no_expiry_recorded/active/expiring_soon/expired/invalid_expiry，
  违规 clean/has_violations/invalid_violations，无到期具名不编
  日期、auto_renew恒False、term_summary按筛选后全部行汇总。
  verify 1401/1401。

- 会员详情登录安全状态（2026-12-28）：详情页/API显本人活跃会话数与最近活动元数据，令牌/引用不回显，锁定不可按用户枚举具名，正式鉴权未接。verify 1404/1404。

## 2026-12-28 会员列表期限/存储/违规筛选（骨架缺口6）
判定：期限/存储/违规状态已可视化，但列表不能按已过期/超配额/
有违规筛选，管理员找不出要处理的人。本件只补只读筛选，
不改档、不续费、不收费。
- app.py 606,572B sha256 e08beedb…（不新增文件、发布清单仍64件）：
  term/storage/violations 三闭集筛选，页/API/CSV 同口径，
  坏值具名 invalid_term/invalid_storage/invalid_violations 回400，
  filtered_total/term_summary/storage_summary 按筛选后全部行
  汇总不被分页截断，payload 带 filters 明标；列表页三下拉
  保筛选、翻页与 CSV 链接保筛选。
- verify.py 454,782B sha256 f82c5b16… 亲跑 1409/1409 exit=0
  （1404→1409，新增5项：组合筛选/空结果具名/坏值具名400/
  页下拉保筛选/CSV同口径）。本地实起 PORT=9079
  health200 sellable=0、login200。
边界：本地样本未部署，筛选不等于生产实时数据已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员列表档位/状态筛选闭集（骨架缺口6）
判定：tier/status 此前不校验，坏值静默空表与其它筛选具名
拒绝不一致，列表页还没有 status 入口。本件只补只读筛选，
不改档、不收费。
- app.py 607,464B sha256 4e5d0022…（不新增文件、发布清单仍64件）：
  档位四闭集 free/entry/medium/advanced、状态照 admin_skeleton
  LADDER 五闭集 clean/warned/restricted/suspended/banned，
  坏值具名 invalid_tier/invalid_status 页/API/CSV 同口径回400，
  payload filters 带 tier/status 明标；列表页补 status 下拉
  保筛选，翻页与 CSV 链接保筛选。
- verify.py 455,726B sha256 45f8d3d8… 亲跑 1412/1412 exit=0
  （1409→1412，新增3项：坏档位/状态具名400含CSV/组合筛选
  filters回显/页status下拉保筛选；旧断言 status=no-such-status
  与 status=active 按新口径改具名拒绝/clean）。本地实起
  PORT=9081 health200、login200。
边界：本地样本未部署，筛选不等于生产实时数据已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员列表筛选后汇总（骨架缺口6）
判定：列表顶部 total_users/admins/members_by_tier/opened_paid
是未筛选全样本，筛选后与行对不上，管理员会看错。本件只补
只读汇总口径，不改档、不收费。
- app.py 609,107B sha256 abad5e0c…（不新增文件、发布清单仍64件）：
  filtered_summary 按筛选后全部行汇总 filtered_users/admins/
  members_by_tier（不含管理员）/opened_paid/opened_users/
  by_status，不被分页截断；summary_scope 明标全样本数字
  all_sample_users_unfiltered、筛选汇总 filtered_rows_all_pages；
  列表页顶部改显总用户（全部样本）+筛选后用户/管理员/付费
  开通/档位分布（筛选后）。
- verify.py 456,963B sha256 3c5b72fc… 亲跑 1415/1415 exit=0
  （1412→1415，新增3项：tier筛选汇总与scope/分页不截断汇总/
  页筛选后标签）。本地实起 PORT=9083 health200 sellable=0、
  login200。
边界：本地样本未部署，汇总不等于生产实时数据已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群消息搜索（骨架缺口6）
判定：两内部群每群有界1000条、只有游标翻页，找旧消息只能
逐页翻。本件只补本地关键词搜索，不接实时、不冒充生产群聊。
- app.py 611,682B sha256 0ddebb4e…（不新增文件、发布清单仍64件）：
  search_page 按发送者+正文大小写不敏感搜索，撤回行原文已清
  永不命中；groups_payload query 校验（>100字具名
  invalid_search_query、空白=无搜索），每群带 search_query/
  matched_count，游标按命中 seq 翻旧；群页搜索表单保 lang/mode、
  命中计数与清除搜索链接；API ?q= 同口径；审计只记 search=yes/no，
  搜索词不入审计。
- verify.py 458,606B sha256 1e96ad4d… 亲跑 1421/1421 exit=0
  （1415→1421，新增6项：双群样本命中/大小写不敏感/撤回不命中/
  坏查询具名/API搜索/页表单与审计脱敏）。本地实起 PORT=9085
  health200 sellable=0、login200。
边界：本地样本未部署，搜索不等于实时/生产群聊已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 管理员审计时间列与时间范围筛选（骨架缺口6）
判定：审计记录带 ts，但审计页不显时间、也不能按时间筛选，
管理员查不出何时发生。本件只补本地只读可视化，不接生产审计。
- app.py 613,053B sha256 ac3dbd87…（不新增文件、发布清单仍64件）：
  audit_list_data 补 since/until epoch 秒闭区间筛选，坏值/负数/
  倒置具名 invalid_audit_time_range 页/API 同口径400，payload 带
  since/until/time_zone_label=Asia/Shanghai (UTC+8)；审计页加
  时间列（CST 明标）、since/until 表单、下一页保时间筛选。
- verify.py 459,845B sha256 1dc5041e… 亲跑 1426/1426 exit=0
  （1421→1426，新增5项：时间范围闭区间/未来since空结果/倒置
  具名400/坏since具名400/页时间列与表单）。本地实起 PORT=9087
  health200 sellable=0、login200。
边界：本地样本未部署，时间筛选不等于生产审计已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 会员详情管理员撤销用户全部会话（骨架缺口6）
判定：会员详情已显登录安全状态，但管理员无处置入口，用户
会话被盗只能等过期。本件只补本地样本管理员撤销，不接正式
鉴权、不改档不收费。
- app.py 615,516B sha256 42450ee4…（不新增文件、发布清单仍64件）：
  POST /users/{id}/sessions/revoke-all 管理员专属未登录401，
  撤销目标全部会话落盘、他人保留、令牌/引用不回显、审计
  只记 revoked 计数；撤销管理员本人具名
  cannot_revoke_own_sessions_here（走设置/退出防误锁），
  未知用户 user_not_found 404；详情页加撤销按钮，HTML
  提交回详情页。
- verify.py 461,473B sha256 db01a005… 亲跑 1431/1431 exit=0
  （1426→1431，新增5项：登录墙/撤销全部2处且他人保留/
  本人具名拒绝/未知404/详情页表单）。本地实起 PORT=9089
  health200 sellable=0、login200。
边界：本地样本未部署，撤销不等于正式鉴权/生产会话已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 待处理注册管理员驳回清理（骨架缺口6）
判定：待处理注册管理员可见但无清理处置，垃圾/误注册只能等
7天TTL。本件只补本地样本管理员驳回，不建账号、不发邮件、
不接正式鉴权。
- registration.py 21,170B sha256 4d00d349…：reject_pending
  只驳 pending_email_verification、已验证待放行具名
  registration_not_rejectable_state 不静默删、未知
  registration_not_found、坏邮箱 invalid_email、哈希随记录
  清、邮箱释放可重注册、落盘0600写失败回滚具名。
- app.py 617,223B sha256 8d233730…（不新增文件、发布清单
  仍64件）：POST /cockpit/registration/reject 管理员专属
  未登录401、未知404、审计只记结果不记邮箱、HTML回注册页；
  管理员注册页待处理行加驳回按钮，公开页无清单无按钮。
- verify.py 463,809B sha256 45dd62b4… 亲跑 1437/1437 exit=0
  （1431→1437，新增6项：登录墙/页驳回表单/驳回清记录/
  邮箱释放重注册/未知404/已验证具名拒绝）。本地实起
  PORT=9091 health200 sellable=0、login200。
边界：本地样本未部署，驳回不等于正式鉴权/邮件投递已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群本人消息编辑（骨架缺口6）
判定：本人群消息误发此前只能撤回重发，无原地编辑。本件只补
本地样本本人编辑，不接实时、不冒充生产群聊。
- app.py 623,198B sha256 d9aa7cc5…（不新增文件、发布清单
  仍64件）：POST /cockpit/groups/{id}/messages/edit 管理员
  专属未登录401，只改发送者本人、他人/未知/空文具名拒绝、
  已撤回具名不复活；原文只留 original_text_sha256 哈希、
  edited_at/edit_count 标记、落盘0600写失败回滚；同幂等键
  重发原文认 duplicate 不冲突；群页本人行编辑表单+已编辑
  标记，审计只记结果不记正文。
- verify.py 466,359B sha256 5c634015… 亲跑 1445/1445 exit=0
  （1437→1445，新增8项：登录墙/本人原地编辑/幂等原文重试/
  他人未知空文具名/页表单标记/审计脱敏/撤回不复活/落盘
  重启0600）。本地实起 PORT=9093 health200 sellable=0、
  login200。
边界：本地样本未部署，编辑不等于实时/生产群聊已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群消息置顶（骨架缺口6）
判定：两内部群重要结论无置顶，找结论只能搜索/翻页。本件
只补本地样本置顶/取消置顶，不接实时、不冒充生产群聊。
- app.py 630,501B sha256 a2182df5…（不新增文件、发布清单
  仍64件）：POST /cockpit/groups/{id}/messages/pin 管理员
  专属未登录401，action闭集pin/unpin坏值具名
  invalid_pin_action、未知消息/群具名拒绝；置顶带
  pinned_at/pinned_by、重复置顶/取消具名unchanged不重复落账；
  payload每群pinned_messages/pinned_count、群页顶部置顶区+
  每行置顶/取消按钮+📌标记；撤回/隐私purge自动清置顶、
  已撤回具名拒绝不复活；落盘0600写失败回滚、旧文件兼容、
  审计只记群/action/结果不记正文。
- verify.py 468,974B sha256 021002c8… 亲跑 1455/1455 exit=0
  （1445→1455，新增10项：登录墙/置顶/payload置顶区/幂等/
  坏action未知具名/页置顶区按钮/审计脱敏/取消置顶/撤回清
  置顶不复活/落盘重启0600）。本地实起 PORT=9095 health200
  sellable=0、login200。
边界：本地样本未部署，置顶不等于实时/生产群聊已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 会员详情管理员备注（骨架缺口6）
判定：管理员处置用户此前无处记跟进事项，只能靠脑记。本件
只补本地样本管理员备注，不接生产、不改档不收费。
- app.py 635,155B sha256 d270dc77…、state_store.py 7,447B
  sha256 aab92dcb…（不新增文件、发布清单仍64件）：POST
  /users/{id}/admin-note 管理员专属未登录401，action闭集
  set/clear、空备注/超500字/未知用户/非管理员具名拒绝；
  备注按目标用户哈希键存既有状态店 admin_notes 段（不新增
  持久路、落盘0600、写失败回滚、原用户ID不落盘），详情页
  备注行+保存/清除表单、详情API带admin_note；admin_only
  明标、永不进用户隐私导出、审计只记动作与长度不记正文。
- verify.py 471,418B sha256 9a4162de… 亲跑 1463/1463 exit=0
  （1455→1463，新增8项：登录墙/保存/详情API/详情页表单/
  审计脱敏/具名拒绝/状态落盘0600哈希键/清除具名空）。
  本地实起 PORT=9097 health200 sellable=0、login200。
边界：本地样本未部署，备注不等于生产用户数据/正式鉴权已接/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 对话队列健康可视化（骨架缺口2）
判定：队列 status 有七态计数，但底部输入页只显待处理/取消/
过期三态，最老待处理等了多久、领取租约何时到期看不见，
卡住/失败无从察觉。本件只补本地样本健康可视化，不接对话
引擎、不编答案。
- skeleton_input.py 50,156B sha256 30fa37f5…、app.py
  635,735B sha256 b68855ae…（不新增文件、发布清单仍64件）：
  status 带 oldest_pending_created_at/age_seconds（无待处理
  具名空 named_empty_no_pending_dialogue 不编数）与
  soonest_claim_expires_at（无领取中为 None）；底部输入页
  七态全显（待处理/已领取/已完成待确认/已确认/已失败/
  已取消/已过期）+最老等待秒数+租约最早到期，具名空明标，
  私密原文不入 status/页。
- verify.py 473,208B sha256 d48fcf55… 亲跑 1468/1468 exit=0
  （1463→1468，新增5项：空队列具名空/最老待处理年龄/
  领取租约到期/页七态/API字段）。本地实起 PORT=9099
  health200 sellable=0、login200。
边界：本地样本未部署，健康可视化不等于对话引擎已接线/上线，
engine_wired恒False、答案恒空，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 待处理找回管理员取消（骨架缺口6）
判定：待处理注册管理员可驳回，但待处理找回只能看不能清，
疑似攻击触发的找回只能等TTL过期、令牌哈希一直活着。本件
只补本地样本管理员取消，不发邮件、不改密码、不接正式鉴权。
- password_reset.py 14,942B sha256 fde68152…、app.py
  637,408B sha256 4830cb65…（不新增文件、发布清单仍64件）：
  cancel_pending 只供管理员端点，取消连令牌哈希一并作废
  token_invalidated=True、落盘0600写失败回滚具名、未知
  password_reset_not_found、坏邮箱invalid_email、过期先清扫
  按未找到具名；POST /cockpit/password-reset/cancel 管理员
  专属未登录401、未知404、审计只记结果不记邮箱，管理员
  找回页每行取消按钮，公开/forgot无清单无按钮防枚举不变。
- verify.py 475,537B sha256 e785afba… 亲跑 1475/1475 exit=0
  （1468→1475，新增7项：登录墙/管理员页取消表单/公开页无
  按钮不枚举/取消作废令牌/未知404坏邮箱具名/审计脱敏/
  落盘重启0600）。本地实起 PORT=9101 health200 sellable=0、
  login200、公开/forgot取消端点0命中。
边界：本地样本未部署，取消不等于邮件投递/正式鉴权已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

- 管理员审计 CSV 导出（2026-12-29，骨架缺口6）：`/audit/export.csv` 管理员专属，筛选同口径导出全部行，含 prev_hash/hash 全量链哈希，sellable=0 本地样本未部署。

- 两内部群消息回复引用（2026-12-29，骨架缺口6）：同群 reply_to_message_id 校验、引用实时解析、目标撤回不泄原文、群页逐条回复表单，sellable=0 本地样本未部署。

- 两内部群消息反应（2026-12-29，骨架缺口6）：闭集四表情本人切换、他人保留、撤回清反应、群页逐条按钮+计数，sellable=0 本地样本未部署。

- 两内部群未读/已读游标（2026-12-29，骨架缺口6）：每成员 read_up_to_seq+unread_count、本人/撤回不计未读、标已读端点具名拒绝、群页未读行+按钮、落盘v2兼容v1，sellable=0 本地样本未部署。

- 左栏徽标接两内部群本地未读（2026-12-29，骨架缺口3/6）：收藏记忆类 badge=掌舵人两群 unread 真数、其余大类仍具名空、生产徽标源未接，sellable=0 本地样本未部署。

- ERP工单人工确认步（2026-12-29，骨架缺口6）：POST /cockpit/erp/confirm 管理员专属，draft→confirmed 落盘、确认后执行仍403关死、重复/未知具名、编号落盘高水位撤回不复用，sellable=0 本地样本未部署。

- ERP工单取消步（2026-12-29，骨架缺口6）：POST
  /cockpit/erp/cancel 管理员专属，draft/confirmed→cancelled
  落盘留痕、原因闭集、重复/未知/坏原因具名、取消后同标题
  可重拟新编号、执行仍403关死，sellable=0 本地样本未部署。

- ERP工单草稿编辑（2026-12-29，骨架缺口6）：POST
  /cockpit/erp/edit 管理员专属，仅 draft 原地编辑落盘、
  已确认/已取消具名拒绝、坏值/重名/无变更具名、执行仍403
  关死，sellable=0 本地样本未部署。

- ERP工单指派负责人（2026-12-29，骨架缺口6）：POST
  /cockpit/erp/assign 管理员专属，负责人闭集掌舵人/DeepRhys/
  六弟，draft/confirmed 可指派/改派/取消指派落盘、已取消/
  闭集外/无变更具名拒绝、汇总 assigned/unassigned、页负责人
  列+逐件表单、执行仍403关死，sellable=0 本地样本未部署。

- 教育P0许可路线纠正（2026-12-29，骨架缺口3/6）：UNICEF
  6/6流CC BY-NC仅内部参考、不进商业供给，商业P0路线
  World Bank+UNESCO UIS候选且许可pending明标，
  unicef_commercial_use计划具名禁止，sellable=0本地样本未部署。

- 备份盘点快照新鲜度派生（2026-12-29，骨架缺口6/7）：
  快照日2026-12-28具名、年龄按CST当日派生、r2_lag_days
  只认快照内日期差、跨日陈旧具名须复查现况未知不假设，
  四证仍0/4，sellable=0本地样本未部署。

- 总线面部署状态纠正（2026-12-29，骨架缺口6）：gw代理
  2026-12-28晚已部署mesh-v1 3a5ef4a6（LIUDI036回执208件/
  6绑定/根200/无key401，主席未独立复测），总线页/API/
  驾驶舱面同口径，admin未部署/health六自测未逐项/真token
  核验欠账具名，收费未开，sellable=0本地样本未部署。

- 数据类型链总线状态纠正（2026-12-29，骨架缺口3/6）：gw
  已部署mesh-v1 3a5ef4a6（LIUDI036回执，主席未独立复测），
  桥接10行blocked_at改membership_supply_not_wired、供给/
  会员切换/收费未开具名，supply_ready_rows恒0，
  sellable=0本地样本未部署。
- 书办计数纠正268→290（2026-12-29，骨架缺口6/7）：照书办日结2026-12-28 23:40（昨日268闭合0+今日新22硬17待裁5、entry_events 0），大脑/图纸/驾驶舱聚合面同口径290/0带构成与证据标签，旧现况口径零残留；verify 1581/1581，sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6，本地未部署、脑写仍阻断。
- 阿拉丁tick观测快照新鲜度（2026-12-29，骨架缺口6）：照
  2026-12-28 22:28哨兵亲读（workflow active、运行0、应到6
  tick全缺席、停滞约8.2h、根因未证），23:13观察结果未入面
  现况未知须复查、不假设恢复/停滞、不手动冒充，verify
  1583/1583，sellable=0本地样本未部署。
- 许可A7签批状态纠正（2026-12-29，骨架缺口6）：CMD036
  A7证据落卡签批生效（2b87dd87f）、openalex单独hold、
  C2 share-alike不签维持hold，许可页/API/驾驶舱聚合面
  同口径旧口径零残留，verify 1585/1585，签批不等于
  可卖/点火，三锁0/19，sellable=0本地样本未部署。

- 网盘云端办公面亲验快照纠正（2026-12-29，骨架缺口6）：
  2026-12-28晚工作台/网盘登录亲验、六按钮手机3x2、页眉真
  时间、每小时摘要同步不恢复2分钟、gw网盘工具亲测、源路径
  具名，快照非现况跨日须复查，聊天投递主席未亲测具名，
  verify 1587/1587，sellable=0本地样本未部署。

- ERP工单期限/逾期派生（2026-12-29，骨架缺口6）：POST
  /cockpit/erp/due 管理员专属，draft/confirmed可设/改/清
  期限落盘、已取消/坏日期/无变更具名拒绝，due_view闭集
  逾期/临期/无期限派生与汇总、页期限列+表单，提醒未接
  执行仍403关死，verify 1596/1596，sellable=0本地样本未部署。

- 安全案件人工复核结论（2026-12-29，骨架缺口6）：POST
  /cockpit/safety/cases/review 管理员专属，结论闭集三项
  落盘、已复核/未知/闭集外具名、已复核不许撤回，页/API/
  聚合面汇总同口径，处置/申诉裁决仍403，verify 1603/1603，
  sellable=0本地样本未部署。

- ERP工单筛选（2026-12-29，骨架缺口6）：状态/负责人/期限
  三闭集筛选页/API同口径、坏值具名400、filtered_total/
  filtered_summary按筛选后汇总与全量ticket_summary分开、
  页表单保选中，执行仍403提醒未接，verify 1610/1610，
  sellable=0本地样本未部署。
- 两内部群@提及（2026-12-29，骨架缺口6）：闭集掌舵人/
  DeepRhys/六弟照正文派生不另存、@DeepRhysX与闭集外不认、
  编辑/撤回自动清提及、mentioned_unread_count与普通未读
  分开、左栏徽标带提及未读汇总、mention_notification_wired
  恒False，verify 1617/1617，sellable=0真数0/118本地未部署。
- BYO-Key断开（2026-12-29，骨架缺口6）：POST
  /cockpit/settings/byo-key/disconnect只清本人配置态、
  他人/语言/称呼/会话不动，未配置具名unchanged，设置页
  已配置才显断开按钮，审计不记钥匙，verify 1624/1624，
  sellable=0真数0/118本地未部署。

- ERP工单进度备注（2026-12-29）：POST /cockpit/erp/note 管理员专属，draft/confirmed可记、cancelled具名拒绝，单条≤500字每单≤50条落盘0600，页进度备注列+逐件表单，审计不记正文；备注不等于执行/提醒/实时，sellable=0真数0/118。

- 外观/锁屏按主人隔离（2026-12-29，骨架缺口6）：皮肤/玻璃/
  光/旋转/星点/提醒/锁屏每人一份不再全局串写/全员锁，
  非管理员主人哈希落盘0600锁屏不落盘，外观面/API/驾驶舱
  入口/聚合面按会话主人，隐私导出/删除含本人外观，
  verify 1638/1638，sellable=0真数0/118本地未部署。
- ERP工单关键词搜索（2026-12-29，骨架缺口6）：q≤100字
  编号/标题/部门/负责人/备注大小写不敏感、与三筛选组合
  页/API同口径、超长具名400、页表单保值、审计不记搜索词，
  verify 1646/1646，sellable=0真数0/118本地未部署。

## 2026-12-29 安全案件申诉登记
已复核安全案件可登记申诉（POST /cockpit/safety/cases/appeal，
管理员专属，理由闭集四项，appeal_pending 落盘0600），
payload/页/聚合面汇总同口径；只登记不裁决，处置/封禁/
申诉裁决仍403。本地样本未部署，sellable=0、charging=false、
真数0/118，verify 1657/1657。

## 2026-12-29 顶栏天气城市用户自设
顶栏天气城市可本人自设/清除（POST
/cockpit/skeleton/topbar/weather-city，set/clear闭集），
按主人隔离哈希落盘0600，未设具名空不猜城市；永不请求
精确位置/定位，设了只存城市名不抓天气
（weather_source_connected恒False）。隐私导出带本人城市、
本地删除清本人城市，审计不记城市。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1667/1667。

## 2026-12-29 左栏账号徽标接本地待处理真数
左栏团队账号徽标接本地待处理店真数（管理员专属：待处理
注册+找回+安全待复核+申诉待裁，只显计数不显身份；
非管理员 named_empty_admin_only 不显数防枚举），左栏
页/API 同口径。本地样本未部署，sellable=0、charging=false、
真数0/118，verify 1673/1673。

## 2026-12-29 线图/媒体偏好按主人隔离
线图自选图与媒体种类/音量/静音按主人隔离（此前全局一份
串用户），非管理员主人哈希落盘0600，线图/媒体页/API与
驾驶舱聚合面按会话主人；隐私导出含本人偏好、本地删除
清本人偏好。本地样本未部署，sellable=0、charging=false、
真数0/118，verify 1680/1680。

## 2026-12-29 隐私删除群足迹闭合
隐私本地删除清群足迹四路：本人原文、他人行本人反应、
本人置顶、本人已读游标（他人反应/置顶/游标保留），
counts带三路removed；导出包group_messages_own带
reactions_given_total/pins_made_total/read_cursors_own
只计数不带原文，非管理员具名空。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1685/1685。

## 2026-12-29 安全页已复核/申诉行可视化
安全页此前只有待复核表，已复核/申诉只有计数；现加两张只读
表（reviewed_cases 显结论与申诉状态、appeal_cases 显理由/
结论/状态，空集具名），撤回标题不上页。只看不处置不裁决。
本地样本未部署，sellable=0、charging=false、真数0/118，
verify 1689/1689。

## 2026-12-29 对话失败/过期主人可见
对话队列 failed/expired 终态入主人清单（此前静默消失）：
list_own 带 terminal_items/terminal_by_state 只显本人
元数据、原文已清不回显、answer恒None，底部输入页加
「我的失败/过期」区，隐私导出带终态元数据。对话引擎
仍未接线不编答案。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1693/1693。

## 2026-12-29 左栏数据工具徽标接ERP期限真数
左栏数据工具徽标接本地ERP工单期限真数（管理员专属：
已逾期+今日到期+7天内临期，每单只计一次，只显计数不显
标题；非管理员 named_empty_admin_only 不显数），左栏
页/API 同口径。本地样本未部署，sellable=0、charging=false、
真数0/118，verify 1699/1699。

## 2026-12-29 安全申诉撤回
安全申诉误登记可撤回：POST /cockpit/safety/cases/appeal-withdraw
管理员专属、原因闭集四项，只清 appeal_pending 待裁态、
保留复核结论与撤回痕（at/reason/ground/total），撤回后
可重新登记；无待裁/未知/闭集外具名拒绝，落盘0600。
撤回不等于申诉裁决/处置。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1708/1708。

## 2026-12-29 已验证待放行管理员驳回
已验证待放行注册可管理员具名驳回（POST
/cockpit/registration/reject-verified，管理员专属，原因
闭集四项 duplicate_account/mistaken_registration/
abuse_suspected/no_longer_needed），此前该状态无处置路径
邮箱永久占用；未验证/未知/闭集外具名拒绝，邮箱释放可
重注册，落盘0600，审计只记原因不记邮箱，公开页无表单
不显邮箱。只驳回不建账号不发邮件。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1716/1716。

## 2026-12-29 草稿登记管理页
21面草稿登记统一管理页 GET /cockpit/drafts（管理员专属，
此前统一撤回只有端点无页面入口）：21集合计数+title/name
身份清单逐件撤回表单，同名多件ambiguous无按钮具名拒绝、
无title/name具名计数不编身份，其它字段不入页/API。
本地样本未部署，sellable=0、charging=false、真数0/118，
verify 1722/1722。

## 2026-12-29 草稿管理入口接驾驶舱聚合面
草稿登记管理页此前是孤儿页：驾驶舱聚合面现带
admin_tools.drafts 管理员真数汇总（21集合件数/非空/歧义/
无身份，身份正文不入）与页入口链接；非管理员
named_empty_admin_only、计数全None不泄规模。本地样本
未部署，sellable=0、charging=false、真数0/118，
verify 1727/1727。

## 2026-12-29 草稿管理页搜索/集合筛选
草稿登记管理页加搜索/集合筛选（此前21集合只能逐个翻）：
q 按集合名/title/name 身份大小写不敏感匹配、正文其它字段
永不参与不入审计，collection 限21闭集，坏值具名400
页/API同口径，筛选后汇总与全量分开、无命中具名空。
本地样本未部署，sellable=0、charging=false、真数0/118，
verify 1736/1736。

## 2026-12-29 持久备份补隐私派生文件
隐私按主人隔离的非管理员派生登记文件此前不在持久层
备份内，恢复会静默丢失；现同目录哈希派生文件一并入备
（条目只记哈希、不记邮箱/路径，松权限/坏文件具名拒绝，
旧十五路备份仍可校验，恢复仍只预览不执行）。本地样本
未部署，sellable=0、charging=false、真数0/118，
verify 1744/1744。

## 2026-12-29 放行预检对齐备份口径
发布前预检此前漏隐私按主人派生文件、不核基文件符号链接，
派生松权限/损坏时预检可报 config_ready 而备份具名拒绝；
现预检复用备份派生扫描逐件同口径核（符号链接/0600/JSON
对象具名卡点，哈希路径不入卡点，放行页/API带派生总数）。
本地样本未部署，sellable=0、charging=false、真数0/118，
verify 1750/1750。

## 2026-12-29 数据类型已选人数汇总
数据类型选择此前只在会员详情逐人可见；现 /api/data-types
带 selection_summary、数据类型页加已选人数（已存/样本）列：
19行逐类计数+分档+超配额人数，只计数不给身份、未知主人
不冒充计入、gap行恒0。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1756/1756。

## 2026-12-29 知识教学需求汇总
三维选择此前只在会员详情逐人可见；现 /api/teaching 带
selection_summary、教学页加需求汇总行：管理员看国家16/
年级10/科目9分布与完整格热门，只计数不给身份、未知主人
不冒充计入，非管理员 named_empty_admin_only 不显数。
栏目仍 OFF_RESERVED、lit_cells=0。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1763/1763。

## 2026-12-29 ERP工单 CSV 导出
ERP工单筛选/搜索后此前只能逐件抄；现 GET
/cockpit/erp/export.csv 管理员专属未登录401，与筛选同口径
导出筛选后全部行（含备注、期限派生、executed/sample_data/
deployed/sellable/charging 明标），公式注入前缀，坏筛选
具名400，页链接保筛选，审计只记计数键不记标题/搜索词。
本地样本未部署，执行/提醒/实时仍未接，sellable=0、
charging=false、真数0/118，verify 1769/1769。

## 2026-12-29 隐私导出包复验
导出包此前只有 content_sha256、无复验入口；现隐私页可
粘贴包 JSON 复验，POST /cockpit/privacy/export-package/verify
管理员专属，只核七段结构与哈希，篡改/缺哈希/密钥字段/
坏JSON具名拒绝，不回显包内容与主人邮箱，审计不记包文。
本地样本未部署，verified 不等于生产导出已接，sellable=0、
charging=false、真数0/118，verify 1776/1776。

## 2026-12-29 安全队列健康
安全待复核/申诉待裁此前只显计数；现 safety_payload 带
queue_health（最老等待秒数、超7天陈旧数、无时刻旧行
age_unknown、无待处理具名空），安全页同口径显行。
只读看积压，不处置不裁申诉。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1781/1781。

## 2026-12-29 对话领取租约续期
对话工人长答超120秒租约此前会到期被另一工人重复领取；
现 renew_claim 凭令牌心跳续期（租约后半程才续、早心跳
unchanged、续期上限10次超限具名、错令牌具名不泄存在、
落盘0600旧文件兼容），底部输入页同口径。引擎仍未接线
不编答案。本地样本未部署，sellable=0、charging=false、
真数0/118，verify 1786/1786。

## 2026-12-29 管理员审计关键词搜索
审计此前只有事件/操作者精确筛选；现 /audit、/api/audit、
/audit/export.csv 同口径支持 q 关键词（事件/详情/操作者
大小写不敏感子串，详情已脱敏，超100字具名
invalid_audit_search_query，页表单/翻页/导出链接保 q，
搜索词不入审计链）。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1792/1792。

## 2026-12-29 会员列表管理员备注可见+筛选
备注此前只在详情；现列表/API/CSV同口径 note=with_note/
without_note 闭集筛选（坏值具名 invalid_note），行只显
admin_note_present/更新时刻、页显有/无备注列，CSV加
admin_note_present 列，备注正文永不入列表/CSV/用户导出。
本地样本未部署，sellable=0、charging=false、真数0/118，
verify 1798/1798。

## 2026-12-29 21面草稿登记统一改名
标题打错此前只能撤回重登；现管理页逐件可改名，
POST /cockpit/drafts/rename 管理员专属，按 title/name
精确恰一件原地改身份、其它字段不动，未知/空新名/无变更/
未找到/同名多件/新名占用具名拒绝，落盘0600写失败回滚，
审计只记集合与结果不记标题。本地样本未部署，
sellable=0、charging=false、真数0/118，verify 1804/1804。

## 2026-12-29 21面草稿同名多件按序号处置
同名多件此前撤回/改名都具名拒绝、无处置路；现按登记
顺序 occurrence 序号逐件撤回/改名（管理页逐件表单），
无序号仍 ambiguous 不误删，坏序号/越界具名，审计不记
标题，落盘0600。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1810/1810。

## 2026-12-29 ERP负责人工作量汇总
ERP页/API 带 assignee_workload：闭集三人+未指派逐桶
待办/草稿/已确认/逾期/临期/无期限只读计数（已取消不计
待办），筛选后另带 filtered_assignee_workload 同口径，
派活依据不等于执行/提醒。本地样本未部署，sellable=0、
charging=false、真数0/118，verify 1816/1816。

- 账号待处理三队列健康（2026-12-29）：管理员在注册/邮箱验证/找回 payload 与注册管理员页看未验证/已验证待放行/找回积压总数、最老等待、24小时内临期，只计数不显身份；公开面恒 None。看队列不等于放行/驳回/发信。
- 21面草稿登记 CSV 导出（2026-12-29）：管理页「导出筛选后 CSV」保 q/collection 筛选，只导身份清单无正文，无身份具名一行，管理员专属。导出不等于生产接线/执行。本地样本未部署，sellable=0、charging=false、真数0/118，verify 1828/1828。
- 对话队列公平领取（2026-12-29）：工人领取按主人活跃名次轮转（领取中占名次、同名次先到先得），后来主人首问不排在他人100件积压之后；status 带 claim_order/pending_owners_total。引擎仍未接线不编答案。本地样本未部署，sellable=0、charging=false、真数0/118，verify 1834/1834。

- ERP工单克隆（2026-12-29）：ERP页逐件「克隆为新草稿」复制部门/优先级/档位/实时分级+负责人，状态回草稿、期限/备注/确认痕迹全清、新编号、源单引用留痕；空标题自动副本递增。克隆不等于确认/执行/提醒。本地样本未部署，sellable=0、charging=false、真数0/118，verify 1841/1841。

- 两内部群跨群转发（2026-12-29）：群页逐条「转发到另一群」日常↔开发复制正文并留原群/原发送者出处，重复转发不重复落账、已撤回不转发不复活，审计不记正文。转发不等于实时已接。本地样本未部署，sellable=0、charging=false、真数0/118，verify 1849/1849。

- 两内部群本人收藏（2026-12-29）：群页逐条「收藏/取消收藏」每成员一份（置顶全群共享、收藏本人专属不共享），「我的收藏」清单已撤回只显状态不泄原文，落盘 v3 兼容旧版、隐私导出计数/删除连带清。收藏不等于实时已接。本地样本未部署，sellable=0、charging=false、真数0/118，verify 1857/1857。

- 2026-12-29 安全案件优先级分诊（缺口6）：low/normal/high/
  urgent 闭集、未设默认 normal，待复核 urgent 先同级先登记
  先，POST /cockpit/safety/cases/priority 管理员专属，
  priority_summary 逐级计数，落盘0600，审计不记标题；
  只排复核顺序，enforced 恒 False，verify 1865/1865。

- 2026-12-29 安全案件复核负责人指派（缺口6）：掌舵人/
  DeepRhys/六弟闭集，pending 可指派/改派/取消指派，
  POST /cockpit/safety/cases/reviewer 管理员专属，
  reviewer_summary 逐人+未指派计数、urgent 无负责人
  单独计数，落盘0600，审计不记标题；只认领复核，
  enforced 恒 False，verify 1874/1874。

- 2026-12-29 安全待复核筛选（缺口6）：priority/reviewer
  （含 unassigned）/category/kind 四闭集组合筛选，安全页
  表单+API 同口径、坏值具名400，payload 带 filtered_cases/
  filtered_total；只看队列，enforced 恒 False，
  verify 1881/1881。

- 2026-12-29 安全待复核 CSV 导出（缺口6）：筛选后整表
  导出 GET /cockpit/safety/export.csv 管理员专属、与筛选
  同口径只导待复核行、列含优先级/负责人与
  enforced/sample/sellable 明标、公式注入前缀、页链接保
  筛选、审计只记计数；只导出，enforced 恒 False，
  verify 1887/1887。

- 2026-12-29 两内部群提及我的未读清单（缺口6）：群页/API
  带 mentioned_unread_own，掌舵人被@未读最旧先看（上限50
  带 total/has_more），自己消息与已撤回不入、无提及具名空；
  只看清单，提及通知未接、realtime 恒 False，
  verify 1893/1893。
- 2026-12-29 ERP工单前置依赖（缺口6）：draft 可设/清 depends_on，
  自依赖/成环/未知/已取消前置具名拒绝，前置未确认 confirm
  具名拦截，dependency_view/summary blocked_by_dependency，
  页列+表单、管理员端点；verify 1902/1902，执行仍关死。
- 2026-12-29 ERP依赖筛选+CSV依赖列（缺口6）：dependency 闭集
  none/confirmed/blocked聚合/三精确态页/API/CSV同口径、坏值
  具名 invalid_erp_filter_dependency、页下拉与导出链接保筛选，
  CSV 加 depends_on/dependency_state/confirmable 列；
  verify 1909/1909，执行仍关死。
- 2026-12-29 ERP已确认退回草稿（缺口6）：confirmed→draft
  清确认痕迹留 reopen 原因/计数，保留编号/备注/负责人/期限，
  下游已确认具名拒绝防链断、草稿下游转 blocked，页表单+
  管理员端点审计只记编号；verify 1917/1917，执行仍关死。
- 2026-12-29 两内部群本人消息草稿（缺口6）：每成员每群一份
  本人专属未发送草稿，刷新不丢、发送同文自动清，落盘v4
  兼容v1/v2/v3、0600，页预填+保存/清除表单，隐私删除
  purge连带清；verify 1926/1926，实时仍未接。
- 2026-12-29 对话终态主人确认清除（缺口2）：本人
  failed/expired 可确认清除转 dismissed 墓碑，哈希/幂等
  保留同键不复活，他人具名不泄、待处理具名拒绝，页逐件
  表单+管理员端点审计只记状态，status 带 dismissed_total；
  verify 1935/1935，引擎仍未接线。

- 2026-12-29 两内部群话题串视图（缺口6）：直接回复最旧先看、
  行 reply_count+页话题串链接/区、已撤回原文不泄、无回复
  具名空、坏参数具名，API thread 同口径；verify 1944/1944，
  实时仍未接。

- 2026-12-29 ERP优先级/部门筛选（缺口6）：priority/department
  闭集精确筛选与既有筛选组合，坏值具名
  invalid_erp_filter_priority/department，页下拉+导出链接
  保筛选，API/CSV同口径；verify 1952/1952，执行/实时仍未接。

- 2026-12-29 ERP闭集标签（缺口6）：阻塞/待核实/周期单/跨系统/
  需亲看每单至多3个，设/改/清+tag筛选（含untagged）+计数+
  CSV列+克隆复制，坏值具名；verify 1963/1963，执行/实时仍未接。

- 2026-12-29 安全待复核期限（缺口6）：pending 可设/改/清
  review_due_date，due_view 派生逾期/今日/临期/已排期/无期限
  具名不编数，due_summary 五态闭合，页列+表单、CSV 两列、
  管理员端点审计只记日期；verify 1973/1973，处置/裁决仍关死。

- 2026-12-29 安全待复核期限筛选（缺口6）：due 五态+
  invalid_due_date 闭集与四筛选组合，坏值具名
  invalid_safety_filter_due，页输入+导出链接保 due，
  API/CSV同口径；verify 1981/1981，处置/裁决仍关死。

- 2026-12-29 ERP工单子任务清单（缺口6）：每单至多20项、
  add/done/undone/remove闭集、完成进度派生（无项具名空）、
  重复/超上限/已取消具名、克隆复制标题重置完成态、页列+
  表单、CSV五列、搜索含子任务标题、审计不记标题；
  verify 1991/1991，执行/提醒/实时仍未接。

- 2026-12-29 ERP子任务清单筛选（缺口6）：checklist闭集
  no_checklist/in_progress/all_done 与既有筛选组合、坏值
  具名invalid_erp_filter_checklist页/API/CSV同400、payload
  带checklist_counts闭合、页下拉+导出链接保筛选；
  verify 1999/1999，执行/提醒/实时仍未接。

- 2026-12-29 ERP子任务未完成确认闸（缺口6）：子任务
  open/坏项>0 人工确认具名 erp_ticket_checklist_incomplete
  拦截带计数，覆写原因闭集三值才放行并落覆写留痕、坏
  原因具名、退回草稿清覆写、无清单/全完成照常确认，
  页确认表单覆写下拉、审计只记编号结果override；
  verify 2006/2006，执行/提醒/实时仍未接。
- ERP工单历史时间线（2026-12-29补）：erp_history_view 只读
  派生确认/退回/取消/编辑/指派/期限/备注/子任务完成痕迹
  按时间排序，重复动作明标 last_only、坏时间戳跳过、旧单
  无创建时间具名 incomplete 不编造，payload/页历史列/CSV
  history 列同口径；verify 2012/2012，执行/提醒/实时未接。
- ERP工单排序（2026-12-29补）：ERP_SORTS闭集
  registered/priority/due，urgent/逾期先、无期限垫后，
  坏值具名invalid_erp_sort页/API/CSV同400，页排序下拉+
  导出链接保sort；verify 2020/2020，执行/提醒/实时未接。
- ERP工单分页（2026-12-29补）：limit(1-200)/offset opt-in
  分页默认全量、坏值具名invalid_erp_pagination页/API同400、
  payload带pagination、汇总仍全筛选口径、CSV仍导出全部、
  页每页/偏移+上/下一页链接保筛选；verify 2028/2028，
  执行/提醒/实时未接。
- 安全待复核关键词搜索（2026-12-29补）：q大小写不敏感搜
  标题/编号/类别/种类/负责人与五闭集组合、超100字具名
  invalid_safety_search_query页/API/CSV同400、页q输入+
  导出链接保q、审计不记搜索词；verify 2036/2036，
  处置/申诉裁决/正式鉴权未接。

安全待复核分页（2026-12-29补）：/cockpit/safety 与
/api/cockpit/safety 支持 limit(1-200)/offset(>=0) opt-in
分页，默认全量，坏值具名 invalid_safety_pagination；
filtered_total 为全筛选数，pagination 带
returned/has_more/next/prev_offset，页上/下一页链接保
筛选，CSV仍导出筛选后全部。本地样本未部署，
sellable=0、charging=false，真数0/118未翻。

安全待复核批量指派负责人（2026-12-29补）：POST
/cockpit/safety/cases/reviewer-bulk 管理员专属，titles 每行
一件至多50件全有全无，任一件无效整批具名拒绝不半批生效，
同人计 unchanged，审计只记计数不记标题；安全页有批量表单。
本地样本未部署，sellable=0、charging=false，真数0/118未翻。

ERP工单批量指派负责人（2026-12-29补）：POST
/cockpit/erp/assign-bulk 管理员专属，ticket_ids 每行一件
至多50件全有全无，任一件未知/已取消整批具名拒绝不半批
生效，同人计 unchanged，审计只记计数不记标题；ERP页有
批量表单。本地样本未部署，executed恒False，sellable=0、
charging=false，真数0/118未翻。

- ERP工单批量人工确认（2026-12-29）：至多50件全有全无、依赖/子任务闸守整批、批量不许覆写、同批前置随批确认、已确认计 unchanged，POST /cockpit/erp/confirm-bulk 管理员专属审计只记计数；只确认登记不执行，sellable=0真数0/118。verify 2071/2071。

- 核实观测历史（2026-12-29）：管理员专属审计清单，顶栏页/API
  同口径 kind/state/q 筛选+分页、最新先看、坏值具名400，
  非管理员具名空，幂等键/摘要永不入，审计不记搜索词；
  只本地记账不抓取，production_connected恒False，
  sellable=0真数0/118。verify 2080/2080。


- 核实观测来源汇总（2026-12-29）：管理员专属，history 按
  筛选后全部行以 source_name+kind 分组 fresh/stale/retracted
  与撤回率、最新年龄，撤回/陈旧多排前，计数闭合
  filtered_total，空集具名，非管理员具名空不显数，顶栏页/API
  同口径；只本地记账不抓取，production_connected恒False，
  sellable=0真数0/118。verify 2086/2086。

- 核实观测批量撤回（2026-12-29）：至多50件全有全无、
  任一件未知/已撤回整批具名拒绝不半批生效、一次落盘
  0600写失败整批回滚、墓碑留同一原因，POST
  /cockpit/skeleton/observation-retract-bulk 管理员专属
  审计只记计数，顶栏页有批量表单；只本地记账不抓取，
  production_connected恒False，sellable=0真数0/118。
  verify 2095/2095。

- 对话已完成答案过期可见（2026-12-29）：主人清单逐件显
  answer_expires_at/剩余秒数/24小时临期，清单与队列状态
  带临期计数与最早过期，无答案具名空，他人不列，底部
  输入页/API 同口径；引擎仍未接线不编答案，sellable=0
  真数0/118。verify 2100/2100。
- 核实观测槽位新鲜到期可见（2026-12-29）：四槽带
  expires_at/seconds_left/stale_seconds/1小时临期，slot_health
  fresh/stale/empty计数闭合=4、最早新鲜到期、无新鲜具名空，
  顶栏页/API同口径；不抓取，生产数据源仍未接，sellable=0
  真数0/118。verify 2106/2106。

- 对话主人待处理配额可见（2026-12-29）：list_own 带
  pending_quota_own 已用/剩余/百分比/ok·near_limit·
  at_limit，只计本人；status 带匿名主人配额分布只计数
  不显身份；坏主人具名空；底部输入页/API同口径。引擎
  仍未接线，sellable=0真数0/118。verify 2114/2114。

- 隐私同意变更历史（2026-12-29）：grant/revoke逐次入账
  seq/changed_at，同值unchanged不入，有界1000件账满
  淘汰最旧撤销不被挡、截断明标，空账具名，落盘0600
  旧档兼容、坏历史具名，本地删除清账计数，隐私页/API/
  导出包consent段同口径；生产同意/导出/删除仍未接，
  sellable=0真数0/118。verify 2122/2122。

- 本人会话到期可见（2026-12-29）：list_own 逐处带
  idle_expires_at/effective_expires_at（绝对过期与空闲
  超时双闸取早者）/expiry_gate/seconds_left/1小时临期，
  own_sessions 带最早到期/临期计数/无会话具名空；
  设置页/API同口径，令牌永不回显；正式鉴权仍未接，
  sellable=0真数0/118。verify 2127/2127。

- 两内部群置顶上限+置顶序（2026-12-29）：每群至多20件
  置顶，超限具名 group_pin_limit_reached 不落盘，达上限
  重复置顶 unchanged、取消释放名额；最近置顶先看
  （pinned_at降序同秒seq降序），payload 带 pinned_limit/
  pinned_remaining/pinned_at_limit/pin_order，群页显
  上限/序/置顶人；实时仍未接，sellable=0真数0/118。
  verify 2134/2134。

- 安全案件内部备注（2026-12-29）：追加式交接备注，作者
  闭集掌舵人/DeepRhys/六弟，每案至多50条/条500字，
  待复核与已复核可记，空文/超长/闭集外/未知/已撤回/
  达上限具名拒绝，落盘0600旧档兼容，撤回清备注正文
  只留哈希墓碑；安全页备注列+表单、payload notes_summary、
  CSV只记notes_total、审计只记计数；备注不等于处置/
  裁决，sellable=0真数0/118。verify 2145/2145。

- 安全申诉待裁分诊序（2026-12-29）：申诉队列按优先级
  降序、同级最旧先，逐件 appeal_age_seconds/状态
  fresh·stale·age_unknown，appeal_triage 汇总 urgent/
  陈旧/最老年龄，空集具名，安全页申诉表加优先级与
  年龄列；只排序不裁申诉不处置，sellable=0真数0/118。
  verify 2151/2151。

- 安全申诉负责人指派（2026-12-29）：申诉待裁可指派
  负责人（闭集掌舵人/DeepRhys/六弟，unassigned取消），
  只认 appeal_pending、非待裁/未知/已撤回/闭集外具名
  拒绝，落盘0600，撤回申诉清指派；appeal_triage 带
  by_appeal_reviewer 与 urgent 无主计数，安全页申诉表
  加负责人列+指派表单，审计不记标题；认领不等于申诉
  裁决/处置，sellable=0真数0/118。verify 2163/2163。

- 安全申诉待裁期限（2026-12-29）：申诉待裁可设裁决期限
  （只认 appeal_pending，空值清除，坏日期/非待裁具名
  拒绝，落盘0600，撤回申诉清期限）；appeal_triage 带
  appeal_due_summary 五态与 urgent 逾期/无期限计数，
  安全页申诉表加期限列+表单，审计不记标题；期限不等于
  申诉裁决/处置，sellable=0真数0/118。verify 2175/2175。

- 安全申诉待裁 CSV 导出（2026-12-29）：GET
  /cockpit/safety/appeal-export.csv 管理员专属未登录401，
  照分诊序导出全部待裁行含负责人/期限/年龄，备注只记
  计数无正文，公式注入前缀，审计只记计数；导出不等于
  申诉裁决/处置，sellable=0真数0/118。verify 2182/2182。

- 安全申诉批量指派负责人（2026-12-29）：POST
  /cockpit/safety/cases/appeal-reviewer-bulk 管理员专属，
  至多50件全有全无、任一件未知/已撤回/非待裁整批具名
  拒绝 applied_total=0 不半批生效，同人计 unchanged，
  落盘0600，审计只记计数不记标题；批量认领不等于申诉
  裁决/处置，sellable=0真数0/118。verify 2193/2193。

- 两内部群消息 CSV 导出（2026-12-29）：GET
  /cockpit/groups/export.csv 管理员专属未登录401，
  group 闭集 daily/dev、q 与搜索同口径，撤回行只显
  state 正文永不入、幂等/正文哈希永不入，公式注入
  前缀，群页链接保 q，审计只记计数；导出不等于实时
  已接，sellable=0真数0/118。verify 2204/2204。

- ERP工单批量取消（2026-12-29）：POST
  /cockpit/erp/cancel-bulk 管理员专属，至多50件全有全无、
  原因闭集、任一件未知/坏状态/有批外已确认下游整批具名
  拒绝 applied_total=0 不半批生效，已取消计 unchanged
  不覆写原原因，同批下游随批取消，落盘0600，审计只记
  计数不记标题；批量取消不等于执行/提醒/实时，
  sellable=0真数0/118。verify 2212/2212。

- 核实观测来源隔离（2026-12-29）：POST
  /cockpit/skeleton/observation-source-quarantine 管理员专属，
  按来源名+种类隔离/解除（上限100、须具名原因、重复
  unchanged），隔离来源新入账具名
  observation_source_quarantined 不落账，幂等重发与其它
  种类不受影响，旧行不删槽位标 source_quarantined、
  撤回才移除；history 带隔离名单、来源汇总 quarantined
  标记，非管理员具名空；落盘 v2 0600、v1 旧档兼容，
  审计只记 kind:action:结果；隔离不等于生产数据源已接，
  sellable=0真数0/118。verify 2225/2225。

- 核实观测来源隔离到期/续期（2026-12-29）：新隔离带
  1/7/30天闭集期限默认7天、闭集外具名拒绝，到期自动
  放行、过期行具名 expired 留名单；显式期限再隔离即
  续期，无显式期限重复仍 unchanged；旧无期限行具名
  legacy_no_expiry 仍挡（fail-closed）可续期转有期限；
  history/status 带已到期/旧无期限/1天内到期/最早到期，
  页表单期限下拉、名单显 state/expires_at/seconds_left；
  到期不等于生产数据源已接，sellable=0真数0/118。
  verify 2235/2235。

- 账号待处理逐行年龄/到期可见（2026-12-29）：注册/找回/
  邮箱验证管理员待处理行逐件带 age_seconds/expires_at/
  seconds_left/expiring_within_24h/waiting_state，未验证照
  created+TTL、已验证具名 named_no_ttl_prune_for_verified
  不编到期、找回照自身 expires_at、坏时刻具名 age_unknown；
  公开页 pending 恒空不枚举，三页加 age/expiry 列；看行
  不等于放行/驳回/发信，sellable=0真数0/118。
  verify 2246/2246。

- 对话本人待处理编辑（2026-12-29）：本人 pending 可原地
  编辑改错字保排位/幂等身份，旧原文不保留、edit_count
  上限100、同文 unchanged；已领取具名
  dialogue_edit_not_pending、他人 dialogue_not_found
  不泄存在；POST /cockpit/skeleton/input-edit、底部输入页
  逐件表单、审计不记原文，落盘0600旧档兼容；编辑不等于
  引擎已接线，sellable=0真数0/118。verify 2256/2256。

- 对话本人待处理置顶（2026-12-29）：每主人至多置顶一件
  pending 急件、置顶另一件移位、重复/取消 unchanged；
  只排本人队列最前，跨主人公平轮转不变，领取消费置顶；
  已领取具名 dialogue_boost_not_pending、他人
  dialogue_not_found 不泄存在；POST
  /cockpit/skeleton/input-boost、底部输入页逐件表单、
  审计不记原文，落盘0600旧档兼容；置顶不等于引擎已
  接线，sellable=0真数0/118。verify 2265/2265。

- 对话本人已完成答案导出（2026-12-29）：GET
  /cockpit/skeleton/input-completed-export.csv 会话本人
  专属未登录401，只导本人已完成行含答案/过期时刻，
  待处理原文/他人答案/终态墓碑永不入，公式注入前缀，
  确认/过期清答案前留底；底部输入页导出链接、payload
  completed_export_scope=own_completed_only、审计只记
  计数；导出不等于引擎已接线，sellable=0真数0/118。
  verify 2271/2271。

- 发布清单闭合+外部依赖具名（2026-12-29）：本目录 py 与64件
  清单恰好相等无重复，漏列/不在盘逐件具名；app.py 目录外依赖
  overview.py 不在清单具名、bundle_standalone_ready=False、
  卡点 external_dependency_not_in_manifest:overview.py，发布页/
  API 同口径；闭合不等于可独立部署/已部署，sellable=0真数0/118。
  verify 2276/2276。

- 外部依赖五件入包（2026-12-29）：overview 后链 tiers/
  membership_switch/switch_wiring/admin_skeleton 五件原文
  合并入 member_overview.py 入清单65件，app.py 不再 sys.path
  目录外 import，external_dependencies=[]、
  bundle_standalone_ready=True（隔离只拷65件实测可起），
  出处哈希 vendored_drift 具名防双正本漂移；包可独立起
  不等于已部署，sellable=0真数0/118。verify 2278/2278。

- 发布包 import 闭合（2026-12-29）：清单闭合外再核 AST 全部
  import（含字面量动态 import）只许本目录模块或标准库，第三方
  具名 external_imports、非字面量动态/坏语法具名，任一在场
  bundle_standalone_ready=False；现第三方无、闭合，发布页/API
  同口径；闭合不等于已部署，sellable=0真数0/118。
  verify 2281/2281。

- 发布包环境变量配置面清单（2026-12-29）：AST 扫描运行时模块
  （verify.py 具名排除）环境读法，只记名字/分类/出处值永不入；
  现闭合40个（密钥3只记名字/路径16/数值13/设置8），动态不可追
  具名 dynamic_env_unresolved，发布页/API 同口径 env_inventory；
  清单齐不等于已配置/已部署，sellable=0真数0/118。verify 2285/2285。

- 持久路径备份范围闭合（2026-12-29）：路径变量16路对账备份
  源15路，差的 MEMBER_ADMIN_ACCESS_LOG_PATH（JSONL 追加访问
  日志非 JSON 状态）具名排除+理由+恢复不重建，scope_closure
  未交代具名 unaccounted 且 closed=False；发布页/API 同口径
  backup_scope_closure，现16=入备15+排除1+未交代0。排除不等于
  已备份、闭合不等于四证已过/已部署，sellable=0真数0/118。
  verify 2289/2289。
- 2026-12-29 发布包运行时要求闭合（骨架缺口6收口）：import闭合只证第三方包无，旧解释器/无时区数据照样起不来。app.py 1,016,051B `bc6bb27e…`（不新增文件、清单仍65件）release_runtime_requirements AST扫版本门特性算 min_python=3.10（zoneinfo since3.9、sys.stdlib_module_names since3.10）、当前3.12.3 meets、8具名时区探针全在 tz_missing=[]、tzdata不在清单内具名系统tzdata或tzdata包、旧解释器具名 python_below_min:3.10、缺时区逐件具名，发布页/API同口径；三路AST共用解析缓存+预筛+闭合签名缓存修发布页超时。verify 2294/2294 exit=0（2289→2294新增5项），实起PORT=9327 health200 sellable=0、login200。边界：本地样本未部署，要求齐不等于已部署，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 发布包出口网络清单闭合（骨架缺口6收口）：新添对外请求此前无人具名。app.py 1,022,982B `843a7c12…`（不新增文件、清单仍65件）release_egress_inventory AST扫运行时模块（verify.py具名排除）出口调用/网络import/硬编码外部URL/动态getattr出口名；现仅两处具名 prod_readback.py urlopen三闸默认关零请求地址只从环境读、release_smoke.py HTTPConnection只连回环显式演练才跑，未交代/动态/硬编码逐件具名closed=False，default_egress=zero_by_default，发布页/API同口径。verify 2298/2298 exit=0（2294→2298新增4项），实起PORT=9329 health200 sellable=0、login200。边界：本地样本未部署，清单齐不等于已部署，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 发布包成员与正本清单双向闭合（骨架缺口6收口）：collect此前收任意顶层.py/.md与65件清单脱钩，未列静默入包、清单丢件包照样自洽通过。release_bundle.py 14,377B `3314674a…`正本清单EXPECTED_ARTIFACTS(65)+EXPECTED_DOCS(4)=69，app.py 1,021,657B `47711836…` RELEASE_ARTIFACTS同源引用；collect未列具名bundle_unlisted_file/缺失具名bundle_expected_missing/秘密先具名，verify_bundle照正本核成员集自洽小包具名bundle_expected_closure_mismatch，bundle_closure/status/发布页/API同口径。verify 2303/2303 exit=0（2298→2303新增5项），实起PORT=9331 health200 sellable=0、login200。边界：本地样本未部署，闭合不等于已部署，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 发布包校验有界+manifest硬闸全核（骨架缺口6收口）：verify此前无界读入（解压炸弹口）、manifest硬闸只核四项，deployed/online/price/entry_total/format/true_numbers篡改照样过。release_bundle.py 18,043B `9777b792…`上限包16MiB/成员256/单成员4MiB/总量16MiB超限具名、硬闸全核篡改具名bundle_gate_claim_invalid、条目恰三键真整数sha格式排序核，status/verify带verify_limits，app.py 1,022,283B `c76d181d…`发布页/API同口径。verify 2308/2308 exit=0（2303→2308新增5项），实起PORT=9333 health200 sellable=0、login200。边界：本地样本未部署，有界校验不等于已部署，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 发布包秘密内容扫描（骨架缺口6收口）：此前只拦秘密文件名，硬编码真值照样入包。release_bundle.py 21,386B `f458f9a5…`八类模式（私钥/AWS/GitHub/api_key_sk/Slack/Google/JWT/硬编码口令赋值）collect入包前与verify验包（含manifest原文）双扫，命中具名bundle_secret_content只记文件+种类值永不回显，status/verify带secret_scan（69件clean、values_included=False、scan_is_no_secret_guarantee=False），app.py 1,024,972B `95745af4…`发布页/API同口径；首扫抓到verify.py三处BYO假钥匙字面量改运行时拼接。verify 2312/2312 exit=0（2308→2312新增4项），实起PORT=9335 health200 sellable=0、login200。边界：本地样本未部署，扫描干净不等于无秘密保证/已部署，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 对话答案待确认徽标（骨架缺口2）：已完成答案此前只在底部输入页可见，别面看不见、未确认7天过期静默丢。app.py 1,030,021B `ec5f0288…`（不新增文件、清单仍65件）dialogue_answer_badge 只计会话本人 completed_awaiting_ack+24小时内过期+本人待处理，答案正文永不入、他人不计、无会话 named_empty_no_session/坏主人 named_empty_invalid_owner 不显数；左栏浏览徽标接本人真数、左栏页/驾驶舱首页/API 同口径显待确认件数+确认链接，确认后清。verify 2319/2319 exit=0（2312→2319新增7项），实起PORT=9337 health200 sellable=0、login200。边界：本地样本未部署，徽标不等于引擎已接线，engine_wired恒False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人会员期限可见（骨架缺口6）：期限/违规此前只在管理员面，用户会员页看不见自己开没开/何时到期/剩几天/自动续费。app.py 1,032,591B `ffebb256…`（不新增文件、清单仍65件）own_membership_term_view 只认会话本人、请求自报身份忽略、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，带 tier/opened/expires_at/state/days_remaining/violations、邮箱/user_id 永不入，auto_renew 恒 False、临期/过期 renewal_needed、renewal_available 恒 False 卡点 charging_not_open_first_charge_reserved、production_term_connected 恒 False，会员页/API own_term 同口径。verify 2327/2327 exit=0（2319→2327新增8项），实起PORT=9339 health200 sellable=0、login200。边界：本地样本未部署，期限可见不等于生产期限/续费/收费已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人存储配额状态可见（骨架缺口6）：个人中心此前只显已用/配额原始字节，看不出百分比/剩余/临满。app.py 1,035,101B `130a737c…`（不新增文件、清单仍65件）own_storage_view 只认会话本人、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，百分比/剩余/状态照 storage_utilization 同口径（80% near_quota/100% at_quota/超 over_quota/无限 unlimited具名）、邮箱/user_id 永不入，upgrade_needed 临满起、upgrade_available 恒 False 卡点 charging_not_open_first_charge_reserved、production_storage_connected 恒 False，设置页/API own_storage 同口径。verify 2335/2335 exit=0（2327→2335新增8项），实起PORT=9341 health200 sellable=0、login200。边界：本地样本未部署，配额可见不等于生产存储/升级/收费已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人数据源/设备/群配额用量可见（骨架缺口6）：个人中心此前只显存储配额，另三项已用/剩余/临满/未含看不见，撞限才被拒。app.py 1,039,280B `c4b4e66c…`（不新增文件、清单仍65件）own_quota_view 只认会话本人、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，sources/devices/groups 逐项 used/quota/remaining/percent/state 照存储同口径（80% near_quota/100% at_quota/超 over_quota/配额0 not_included/无限 unlimited/坏值具名）、汇总计数、邮箱/user_id 永不入，upgrade_needed 临满起、upgrade_available 恒 False 卡点 charging_not_open_first_charge_reserved、production_quota_connected 恒 False，设置页/API own_quota 同口径。verify 2343/2343 exit=0（2335→2343新增8项），实起PORT=9343 health200 sellable=0、login200。边界：本地样本未部署，配额可见不等于生产配额/升级/收费已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人数据类型选择可见（骨架缺口3/6）：数据类型页此前只有管理员汇总，本人看不见已选几类/配额剩余/降档超配额。app.py 1,042,688B `7e3312d3…`（不新增文件、清单仍65件）own_data_selection_view 只认会话本人、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，已存胜样本、降档超配额具名不截断，带 quota/selected_total/remaining/over_by/state、邮箱/user_id 永不入，upgrade_available 恒 False 卡点 charging_not_open_first_charge_reserved、supply_ready/production_supply_connected 恒 False，数据类型页/API own_selection 同口径。verify 2351/2351 exit=0（2343→2351新增8项），实起PORT=9345 health200 sellable=0、login200。边界：本地样本未部署，选择可见不等于生产供给/升级/收费已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人权益开关可见（骨架缺口6）：权益此前只在管理员详情，用户会员页看不出自己开哪些；样本行不含基础四项（免费显空）、中级以上行列 matrix_social 与 OFF_RESERVED 冲突照抄冒充开通。app.py 1,046,600B `17b3a3b0…`（不新增文件、清单仍65件）own_entitlements_view 只认会话本人、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，10项四态 basic_free4/granted_in_sample_row/not_granted/off_reserved_incl_admin2（matrix_social 与 call 恒关含管理员，listed_in_row 照实不冒充）计数闭合、邮箱/user_id 永不入，upgrade_available 恒 False 卡点 charging_not_open_first_charge_reserved、judge_in_membership/bus_only_verifies 明标、production_membership_connected 恒 False，会员页/API own_entitlements 同口径。verify 2359/2359 exit=0（2351→2359新增8项），实起PORT=9347 health200 sellable=0、login200。边界：本地样本未部署，权益可见不等于生产会员判定/升级/收费已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 本人账号状态阶梯可见（骨架缺口6）：个人中心此前只显 status 原始值，看不出五级阶梯位置/下一级/违规一致性/申诉口径。app.py 1,051,509B `428b6c93…`（不新增文件、清单仍65件）own_account_standing_view 只认会话本人、无会话 named_empty_no_session/未知 named_empty_unknown_user 不回退管理员不编数，阶梯照 member_overview LADDER 正本 clean/warned/restricted/suspended/banned（violations 驱动 rung），带 rung_position/expected_status_from_violations/status_violations_consistent（不一致具名不静默改写）/next_status/violations_to_next，坏值具名、邮箱/user_id 永不入，appeal_needed 非 clean 起、appeal_live 恒 False 卡点 appeal_designed_not_live、enforcement_live/standing_is_enforcement/production_standing_connected 恒 False，设置页/API own_standing 同口径。verify 2368/2368 exit=0（2359→2368新增9项），实起PORT=9349 health200 sellable=0、login200。边界：本地样本未部署，阶梯可见不等于处置/申诉裁决/正式鉴权已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 对话已完成答案反馈（骨架缺口2）：确认清答案时质量信号全丢，坏答案无痕。skeleton_input.py 84,273B `288418d6…` rate_completed 只认本人 completed、评级闭集 helpful/not_helpful、闭集外具名 dialogue_answer_rating_invalid、他人 dialogue_not_found 不泄存在、非 completed 具名 dialogue_answer_not_rateable、同评 unchanged 改评带 previous_rating；落盘0600空评级不落盘保旧档形状、坏评级具名 corrupt，确认/过期/驳回墓碑只留评级不留答案正文，status 带 helpful/not_helpful/rated/unrated 计数具名空、answer_rating_is_engine 恒 False。app.py 1,053,025B `66430614…`（不新增文件、清单仍65件）POST /cockpit/skeleton/input-rate 本人专属、底部输入页逐件有用/没用表单、审计只记评级不记答案，页/API 同口径。verify 2379/2379 exit=0（2368→2379新增11项），实起PORT=9351 health200 sellable=0、login200。边界：本地样本未部署，反馈不等于引擎已接线，engine_wired恒False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 对话已完成答案追问链（骨架缺口2）：已完成答案只能确认清掉或等过期，追问新开无链丢上下文。skeleton_input.py 94,993B `d94fe551…` follow_up_completed 只认本人 completed、他人 dialogue_not_found 不泄存在、非 completed 具名 dialogue_followup_not_completed；子件新 pending 继承 intent/target/role/tier、只链 parent_dialogue_id 不复制父答案正文、父保 completed，followup_depth 上限20超限具名、配额同 enqueue、幂等按主人隔离 duplicate/冲突具名；落盘0600根行不落链字段保旧档、坏链具名 corrupt，list_own/claim/status 带 parent/depth/followup 计数、followup_is_engine 恒 False。app.py 1,054,710B `f5ab9072…`（不新增文件、清单仍65件）POST /cockpit/skeleton/input-followup 本人专属、已完成逐件追问表单、审计不记正文，页/API 同口径。verify 新增11项 2379→2390，实起PORT=9353 health200 sellable=0、login200、未登录追问403。边界：本地样本未部署，追问不等于引擎已接线，engine_wired恒False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 两内部群本人草稿到期（骨架缺口6）：未发送草稿此前无期限，旧草稿永久复活。app.py 1,057,150B `6d3069f9…`（不新增文件、清单仍65件）GROUP_DRAFT_TTL_SECONDS=7天，draft_own 带 age_seconds/expires_at/seconds_left/ttl_seconds/expiring_within_24h、空具名 named_empty_no_group_draft 字段 None 不编数；到期具名 expired_group_draft_pruned 清正文落盘0600不回显、剪枝写失败具名 expired_group_draft_prune_write_failed 仍藏正文；同文未过期 unchanged 不续期、同文已过期新保存刷新。群页/API draft_ttl_seconds/draft_expiry_is_realtime=False 同口径。verify 2398/2398 exit=0（2390→2398新增8项），实起PORT=9355 health200 sellable=0、login200。边界：本地样本未部署，到期不等于实时已接，realtime恒False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 两内部群消息编辑窗口（骨架缺口6）：本人消息此前无时限可改，旧结论静默改写、回复/反应指向正文已变。app.py 1,059,996B `26772821…`（不新增文件、清单仍65件）GROUP_EDIT_WINDOW_SECONDS=900照 created_at，窗口内带 edit_deadline_at/edit_seconds_left、过期具名 group_message_edit_window_expired 带年龄不改写、created_at 缺失/未来具名 group_message_edit_window_unknown fail-closed、同文 unchanged 不挡；群页窗口内编辑表单+剩余秒、过期显不可改写只留撤回，payload/API edit_window_seconds/edit_window_is_realtime=False 同口径。verify 2405/2405 exit=0（2398→2405新增7项），实起PORT=9357 health200 sellable=0、login200。边界：本地样本未部署，窗口不等于实时已接，realtime恒False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 空闲自动锁屏（骨架缺口6）：锁屏此前只能手动、离开座位敞着，会话空闲注销30分钟太粗。app.py 1,063,912B `cd78b67b…`（不新增文件、清单仍65件）AUTO_LOCK_CHOICES=(0,300,900,1800)默认关、闭集外具名 auto_lock_seconds_invalid；apply_auto_lock 已锁保原因、未启用 named_auto_lock_disabled、无基线 named_no_activity_baseline_set 先立基线、到期 idle_auto_locked、活动刷新，/cockpit 先判，手动 manual_lock、解锁重置，auto_lock_is_logout 恒 False；state_store.py 12,194B `c1689b3a…` 白名单闭集校验、基线/原因/locked 不落盘；外观页/API/聚合面同口径。verify 2414/2414 exit=0（2405→2414新增9项），实起PORT=9359 health200 sellable=0、login200。边界：本地样本未部署，自动锁不等于正式鉴权已接，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 ERP工单关注者（骨架缺口6）：工单此前只有负责人一人、相关人无处登记靠口头盯。app.py 1,071,235B `d2519f83…`（不新增文件、清单仍65件）关注者闭集三人每单至多2人、负责人具名 erp_assignee_already_responsible 不重复、闭集外/重复/超上限/已取消具名拒绝、同集 unchanged、坏值具名计数负责人混入照实标、无关注者具名空、watchers_are_reminder 恒 False；指派/批量指派移出新负责人、克隆带关注者剔负责人、筛选 watcher/unwatched 坏值具名、计数/关键词/历史/CSV列、ERP页列+筛选+表单、端点管理员专属审计只记件数。verify 2425/2425 exit=0（2414→2425新增11项），实起PORT=9361 health200 sellable=0、login200。边界：本地样本未部署，关注者不等于提醒/执行/实时已接，reminder_wired 恒 False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 ERP工单暂缓到期（骨架缺口6）：等外部/等掌舵人此前只能口头放着、逾期照催确认照点、到期无人具名。app.py 1,081,466B `6a23f33c…`（不新增文件、清单仍65件）唤醒日+原因闭集四项、未来1..90天外具名拒绝、同日同因 unchanged、空/none 清、到期 snooze_expired 待唤醒不自动改状态、暂缓中单件/批量确认具名 erp_ticket_snoozed 拦截、克隆清暂缓、筛选 snooze 三态坏值具名、计数/汇总/历史/CSV列、ERP页列+筛选+表单、端点管理员专属审计不记标题。verify 2437/2437 exit=0（2425→2437新增12项），实起PORT=9363 health200 sellable=0、login200。边界：本地样本未部署，暂缓不等于提醒/执行/实时已接，reminder_wired 恒 False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 线图自添加源按主人隔离（骨架缺口6）：自添加源此前全局一份全量回显，任一用户源名/URL 对所有人可见，与用户钥匙用户层冲突，且无本人删除、URL 可带 api_key 落盘。app.py 1,086,755B `2f83e412…`（不新增文件、清单仍65件）登记带 owner_hash 不回显、own_chart_sources 只列本人、旧无主行只管理员具名 legacy_unowned_admin_only、同名按主人判重、每主人上限20具名、URL 禁 userinfo/敏感查询/片段具名 source_url_must_not_carry_credentials、本人删除他人不泄存在写失败回滚、页/API 只显本人+删除表单、隐私导出带本人源/删除连带清计 chart_sources_removed。verify 2446/2446 exit=0（2437→2446新增9项）。边界：本地样本未部署，隔离不等于源已接通，connected恒False、view_only、六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。
- 2026-12-29 万物接口端点撤销/降权（骨架缺口6）：登记 act_irreversible 此前无撤销无降权，设备丢了预览仍放行。app.py 1,093,773B `0753ca61…`（不新增文件、清单仍65件）revoke_thing 原因闭集四项、闭集外/未知具名、已撤销 unchanged 墓碑保留；set_thing_scope 只降不升、同级 unchanged、升权具名 thing_scope_upgrade_forbidden、已撤销 thing_revoked；预览已撤销具名拒绝、同名重登复活待核验计 reactivations、落盘草稿店 update_record 0600 写失败回滚；payload 带总数/待核验/已撤销/在册范围计数/不可逆在册数，页逐件表单+计数、端点管理员专属审计只记名与结果。verify 2458/2458 exit=0（2446→2458新增12项），实起PORT=9367 health200 sellable=0、login200。边界：本地样本未部署，撤销不等于生产连接已断，connected/executed 恒 False，六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 开发者市场双审登记（2026-12-29）

市场草稿能力/合规两闸分开登记（capability/compliance，
pending/pass/fail），不过须照闸具名原因，双过只到
review_passed_market_closed 仍未上架不可售；同判
unchanged、改判带 previous、旧行坏值具名不编通过。
市场页逐件双审表单，端点 POST /cockpit/market/review
管理员专属。本地样本未部署，open/published/purchasable
恒 False、price 恒 None、sellable=0、charging=false、
真数0/118。verify 2470/2470。

## 媒体自添加源按主人隔离（2026-12-29）

媒体源此前全局回显、无本人删除、URL 可带凭证落盘。现登记
带 owner_hash 只列本人、旧无主行管理员具名、同名按主人
判重、上限20件、URL 禁凭证具名、本人删除端点
POST /cockpit/media/sources/delete、隐私导出/删除连带。
本地样本未部署，connected/key_stored/key_in_bus 恒 False，
sellable=0、charging=false、真数0/118。verify 2479/2479。

## 开发者市场被拒草稿整改重提（2026-12-29）

被拒后同名此前被 duplicate 永久占位、只能撤回丢双审历史。
现 `resubmit_market_listing` 只认 review_rejected：被拒闸
重置 pending、已过闸保留、旧拒因 previous_failures 留痕
有界20件、resubmit_count 照实增，可改类目/接口地址照提交
同口径校验，端点 POST /cockpit/market/resubmit 管理员专属
审计不记 URL，市场页被拒行重提表单。本地样本未部署，
open/published/purchasable 恒 False、price 恒 None、
sellable=0、charging=false、真数0/118。verify 2488/2488。

## 阿拉丁新源桥接处置（2026-12-29）

新源分类后此前只有 pending_bridge、桥接/保留无处落。现
`assign_aladdin_bridge` 处置闭集 bridged/internal_only/hold：
桥行照分类映射10类→10行错配具名、保留类误桥具名、gap行
不可桥；internal_only（人道/地理/文化/通用）与 hold
（生物/新闻）须具名原因+释放条件；同处置 unchanged、改
处置留 previous，落盘0600。payload bridge_summary 四态
闭合、页处置列+表单、端点 POST /cockpit/aladdin/bridge
管理员专属审计不记源名。本地样本未部署，桥接不等于入账/
计数/采集/供给，ledgered/counted/collected/supply_ready
恒 False、sellable=0、charging=false、真数0/118。
verify 2497/2497。

## 军师简报多源三角对账（2026-12-29）

简报此前只登记一个输入源、预览不具名源不足。现
`set_junshi_evidence` 闭集六输入增删证据源：≥3个不同源
triangulation_ready、不足 insufficient_sources_named 带缺数、
坏源 evidence_invalid_named、删最后一源具名拒绝、同源
unchanged，落盘0600；预览源不足卡点具名，payload
evidence_summary 三态闭合，军师页证据列+逐件表单、端点
POST /cockpit/junshi/evidence 管理员专属审计不记标题。
本地样本未部署，源齐不等于判定/执行/上线，
evidence_is_verdict/verdict待补/executed恒False、
sellable=0、charging=false、真数0/118。verify 2506/2506。

## 总线路由 D1 写入预算（2026-12-29）

路由此前无写入估算、未预算静默堆积。现
`set_bus_route_d1_budget` 模式闭集批量结算/只读零写，
per_event 具名禁止，坏行数/超10万上限/只读非零/批量零
具名拒绝、同值 unchanged，落盘0600；汇总三态闭合、
估算总量对70k预警/90k熔断/10万上限与余量，预览未预算
卡点具名，页逐件表单/API 同口径，端点
POST /cockpit/bus/routes/d1-budget 管理员专属审计不记名。
本地样本未部署，估算不等于生产计量、registered/deployed
恒 False、sellable=0、charging=false、真数0/118。
verify 2515/2515。

- 数据炼金阶梯前置（2026-12-29）：草稿逐件派生
  prerequisite/missing/ladder_state，每层须同数据类型低层
  草稿齐备、缺层具名 ladder_prerequisites_missing_named、
  坏行 ladder_invalid_named；预览缺层卡点具名入 blockers、
  ladder_ready/ladder_is_supply=False，payload ladder_summary
  三态闭合，页/API 同口径。本地样本未部署，transactions=0、
  sellable=0、charging=false、真数0/118。

- 大脑对齐草稿核实登记（2026-12-29）：草稿逐件派生
  verification_state 三态、written/readback 恒 False；
  verified 须照证据种类闭集、缺证据具名拒绝、同判
  unchanged、落盘0600，预览未核实卡点具名，payload
  verification_summary 三态闭合、页/API 同口径，端点
  POST /cockpit/brain/verification 管理员专属审计不记标题。
  本地样本未部署，核实不等于写入/回读、脑写仍阻断、
  sellable=0、charging=false、真数0/118。verify 2531/2531。

- 意义引擎查询多语言多法登记（2026-12-29）：判重改
  text+language+method 三元组，同文多语言多法照实登记；
  查询视图逐件 query_state/method_state 降级具名、坏行
  query_invalid_named、executed/results 恒空，payload
  query_summary 计数闭合 summary_is_retrieval=False；
  预览同文多行具名歧义带候选、带语言方法精确选一件、
  路由逐法状态降级具名入卡点；草稿身份只对
  meaning_queries 以 text 为身份，统一撤回/改名/搜索
  可达 occurrence 消歧。本地样本未部署，登记不等于
  已检索、delivered=0、sellable=0、charging=false、
  真数0/118。verify 2542/2542。

- 三能力主归属逐引擎映射闭合（2026-12-29）：照12映射正本
  逐引擎登记主归属+次职，engine_ability_mapping_view 派生
  闭合（12恰一主归属、5/3/4与声明闭合、次职不重复计、
  其余14不映射；漏/双/未知/坏/次职含主逐件具名），
  payload/预览/引擎页映射表同口径。本地样本未部署，
  映射齐不等于已应用/试行/定版，sellable=0、
  charging=false、真数0/118。verify 2549/2549。

- 协同办公预留面/分级运输派生（2026-12-29）：通讯面
  通话 OFF_RESERVED 此前可登记秒级计划冒充
  pending_event_wiring；office_plan_view 逐件派生
  off_reserved_call_named/坏行具名/三档运输状态
  （秒级2分钟轮询未证、分钟级轮询不冒充真实时、
  批处理轮询相容），预览卡点具名、plan_summary
  计数闭合 summary_is_realtime=False，页/API 同口径。
  本地样本未部署，派生不等于通话开通/真实时，
  sellable=0、charging=false、真数0/118。
  verify 2556/2556。

- 许可计划区域前置派生（2026-12-29）：licence13 此前
  原样回显看似一揽子待签、点火/首抓冒充
  pending_signoff；licence_plan_view 逐件派生四区前置
  （A7已生效、openalex/B/C/D hold 具名/三锁0/19/
  点火首抓 reserved_named），种类区域不配具名
  licence_kind_area_mismatch，坏行具名篡改不能自称
  签核，预览卡点具名、plan_summary 计数闭合
  summary_is_signoff=False，页/API 同口径。本地样本
  未部署，派生不等于签核/点火/开卖，sellable=0、
  charging=false、真数0/118。verify 2565/2565。

- 网盘云端计划区域前置派生（2026-12-29）：计划此前原样
  回显、种类区域不配不具名、聊天投递未证冒充
  pending_sync_verify；cloud_plan_view 逐件派生四区前置
  （workbench/netdisk 快照2026-12-28亲验陈旧复查具名/
  wiki_sync 每时覆盖不冒充真实时/chat_awareness
  chat_delivery_unproven_named），种类区域不配具名
  cloud_kind_area_mismatch，坏行具名篡改不能自称上线，
  预览卡点具名、plan_summary 计数闭合
  summary_is_online=False，页/API 同口径。本地样本
  未部署，派生不等于同步/上线/现况已复查，sellable=0、
  charging=false、真数0/118。verify 2574/2574。

- 运行矩阵线实物证据+等牌登记（2026-12-29）：线此前
  artifact 恒 None、无等牌，双账分不出待补/卡点，且可派活
  给掌舵人席；工作席只 deeprhys/liudi 非工作席具名拒绝，
  runtime_line_view 三态派生（证据待主席验收/挂等牌/无实物
  具名待补）坏行具名篡改不能自称验收，
  set_runtime_line_evidence 二选一互斥 unchanged 落盘0600，
  预览卡点具名、line_summary 计数闭合
  summary_is_acceptance=False，页逐件表单/API 同口径、端点
  管理员专属审计不记标题路径。本地样本未部署，证据不等于
  验收/派单/执行/实时，sellable=0、charging=false、
  真数0/118。verify 2585/2585。

- 备份任务四证映射+保留域派生（2026-12-29）：任务此前种类×
  目标任意配、解密/只留2份与普通任务同 pending_proof；
  BACKUP_KIND_PROOFS 照四证映射，decrypt/keep2 具名
  reserved_named（凭据/删除批准保留掌舵人、keep2只复核
  不删），warehouse 非四证只许仓面不凑数，种类目标不配
  具名 backup_kind_target_mismatch，坏行具名篡改不能自称
  已执行/四证已过，预览保留卡点具名、task_summary 计数
  闭合 summary_is_proof=False，页/API 同口径。本地样本
  未部署，登记不等于同步/解密/删除/恢复，四证0/4，
  sellable=0、charging=false、真数0/118。verify 2594/2594。

- 图纸导航跨表对账（2026-12-29）：面表此前只自证计数闭合，
  挂载数据口/大类/预留表漂移静默；blueprint_navigation_
  reconciliation_view 逐面核 id/label/path/system/class 与
  挂载一致、路径与数据口唯一、预留恰三面灰显不可激活、
  ready_production 恒0，漂移具名 navigation_drift_named
  带 problems，payload/预览/页/驾驶舱摘要同口径，
  reconciliation_is_deployment=false。本地样本未部署，
  对账不等于部署/上线，sellable=0、charging=false、
  真数0/118。verify 2601/2601。

- 两内部群本人免打扰（2026-12-29）：徽标此前普通未读与
  @提及同显、无免打扰；落盘 v5 muted 本人×群（旧 v1–v4
  兼容、坏行具名、0600写失败回滚），只压左栏徽标普通
  未读、未读照计、@提及仍显徽标（badge_total/
  muted_suppressed_total），群页表单+端点管理员专属审计
  只记动作，隐私导出/删除含本人免打扰。本地样本未部署，
  通知/实时仍未接，sellable=0、charging=false、
  真数0/118。verify 2612/2612。

- 万物接口端点待核验到期（2026-12-29）：登记此前无限期
  pending_verify、旧手脚预览照旧放行；30天核验窗临期
  7天具名，过期/坏窗（旧行无时刻/窗长篡改）预览具名
  拦截，续核验只在临期/过期/坏窗开新窗太早 unchanged，
  页核验窗列+表单/API计数同口径、端点管理员专属审计
  只记结果。本地样本未部署，续窗不等于已核验/已接通，
  sellable=0、charging=false、真数0/118。verify 2622/2622。

- 外观本人预设（2026-12-29）：外观此前只有一份当前值、
  调好的搭配换一套全丢；本人预设只存视觉五项（皮肤/
  玻璃/光/旋转/星点，锁屏/提醒/自动锁不进预设应用不改），
  本人隔离至多10件、名1–24字，同值 unchanged、满额/
  坏名/未知/篡改具名，落盘偏好店 appearance_presets
  主人哈希白名单0600写失败回滚，页表+表单/API同口径、
  端点管理员专属审计不记名，隐私导出/删除含本人预设。
  本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2633/2633。

- 本人通知偏好（2026-12-29）：六类通知此前无偏好面、
  免打扰时段无处设；类别闭集六项（提及/对话/ERP/安全/
  会员/系统）+免打扰时段本人自设，闭集外/坏布尔/坏
  时段/起止相同具名拒绝、同值 unchanged、落盘
  user_settings 主人哈希白名单0600写失败回滚，篡改行
  notifications_invalid_named，channel 恒 in_app_only、
  邮件/推送/投递恒未接 preference_is_delivery=False，
  设置页表单/API同口径、端点管理员专属审计只记计数，
  隐私导出/删除含本人偏好。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2642/2642。

- 本人常用面收藏（2026-12-29）：左栏34面此前无本人钉面、
  常用面每次翻六大类；本人隔离至多8件照钉序，预留面
  （教学/矩阵/通话）具名不可钉、未知/坏动作/满额具名
  拒绝、同态 unchanged，落盘 user_settings 主人哈希
  白名单0600写失败回滚，篡改行 pinned_faces_invalid_named，
  pin_is_activation 恒 False。左栏页表单+端点管理员专属
  审计只记动作，settings/left-rail API 同口径，隐私
  导出/删除含本人钉面。本地样本未部署，sellable=0、
  charging=false、真数0/118。verify 2652/2652。

- 左栏34面搜索（2026-12-29）：找面此前只能翻六大类、
  预留/内部面混排看不出状态；关键词+大类/类/系统
  三闭集筛选，坏筛选/超长/非文本具名拒绝不静默全量，
  空结果 named_empty_no_face_match，逐件 state 预留
  灰显/管理员面/用户面、pinned_own 照本人钉面派生，
  三路计数闭合 matched_total，search_is_activation/
  reserved_openable 恒 False。左栏页搜索表单+结果列
  预留面不给链接、API face_search 同口径、坏筛选400。
  本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2661/2661。

- 本人对话未发送草稿（2026-12-29）：底部输入此前刷新/
  切面丢未发送原文；本人隔离草稿文本≤2000字+对象+附件
  7天过期不复活，预留对象不可存、空/超长/未知具名拒绝、
  同文 unchanged，落盘主人哈希白名单0600写失败回滚，
  篡改/过期具名原文不回显。输入页预填+保存/清除表单、
  API dialogue_draft 同口径、端点管理员专属审计不记
  原文，发送同文自动清，隐私导出只元数据、删除清本人。
  sent/queued/engine_wired 恒 False。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2672/2672。

- 本人账号安全活动（2026-12-29）：设置面此前只显活跃
  会话数，异常登录无处核对；活动账事件闭集七类
  （登录成功/失败/锁定/登出/撤销单会话/撤销其它/
  管理员撤销），只记 kind/at/count 有界50件，本人隔离
  落盘主人哈希白名单0600写失败回滚，邮箱/IP/密码/令牌
  永不入账，未知邮箱失败不建账防枚举，篡改行
  security_activity_invalid_named。设置页活动卡+
  settings API 同口径 by_kind 闭合，隐私导出/删除含
  本人活动。formal_auth_connected/
  activity_is_production_auth 恒 False。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2684/2684。

- ERP工单周期规则（2026-12-29）：「周期单」标签此前无
  周期规则/下次发生日，只能克隆手工重拟；规则闭集
  none/daily/weekly/monthly+间隔1..12+可选截止日，
  锚=期限日无期限具名拒绝，派生下次发生/错过次数/
  upcoming至多3次，月规则月末钳位不漂移，截止后
  recurrence_ended_named、坏值/缺锚具名，同值
  unchanged、落盘0600，克隆清周期，历史带
  recurrence_set。payload筛选/计数/汇总、页周期列+
  表单、CSV五列、端点管理员专属审计只记状态，
  auto_create/reminder_wired 恒 False。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2697/2697。

- 两内部群定时发送登记（2026-12-29）：草稿此前无发送
  时刻、约钟点发只能守时钟；店面落盘 v6 scheduled
  本人×群至多20件、未来至多30天，过去/太远/坏值具名
  拒绝、同文同时 unchanged，旧 v1–v5 兼容、坏行具名、
  0600回滚。到期只具名 due_named_not_sent、sent/
  auto_send_wired 恒 False 不冒充已发，取消只认本人
  不泄他人存在。payload/群页表单/端点管理员专属审计
  不记原文，隐私导出只计数、删除 purge 含定时件。
  本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2707/2707。

- 两内部群投票（2026-12-29）：群内此前只能靠消息争论、
  团队偏好无处计票；店面落盘 v7 polls 每群至多20件、
  问题≤200字、选项2–6个不重复，坏值具名拒绝、同题
  进行中 unchanged，旧 v1–v6 兼容、坏行具名、0600回滚。
  计票逐读派生不存计数，投票可改、关闭/删除只认发起人
  且删除只删已关闭，平票/零票/胜出 outcome 具名，
  result_is_decision 恒 False 不冒充裁定。payload/群页
  表单/端点管理员专属审计不记问题，隐私导出只计数、
  删除 purge 含发起件与本人票。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2718/2718。

- 数据类型本人关注清单（2026-12-29）：19行此前只有深选
  配额选择，盯某类（含 gap 灰行）只能占名额或无处记；
  本人隔离至多10件，关注/取消闭集、未知/坏动作/满额
  具名拒绝、同态 unchanged，落盘 user_settings 主人
  哈希白名单0600写失败回滚。逐件 watch_state 分
  bridged/gap/许可受阻具名+chain_blocked_at，计数闭合，
  篡改具名不编数，watch_is_selection/
  consumes_deep_quota/notification_delivery_wired 恒
  False。payload/数据类型页表单/端点管理员专属审计只记
  动作，隐私导出/删除含本人关注。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2729/2729。

- 数据类型对比视图（2026-12-29）：19行此前只能逐行看，
  深选配额有限时选哪类无处并排比；2–4类只读对比派生
  桥接/卡数/权威源/链卡点/已选人数/本人已选关注/本人
  深度/四档深度，计数闭合、differences 六字段具名，
  无请求具名空、件数外/重复/未知/坏 id 具名拒绝。
  payload compare、页四下拉表单+对比表（重复 query 键
  被 url_guard 拦，故 compare1..4）、API 认 compare=a,b，
  坏对比页/API 400，审计只记键名。compare_is_
  recommendation/selection、consumes_deep_quota、
  supply_ready 恒 False。本地样本未部署，sellable=0、
  charging=false、真数0/118。verify 2740/2740。

- 本人媒体源编辑（2026-12-29）：登记错名/错类/错地址此前
  只能删除重登；edit_own_media_source 只认本人行（他人/
  未知同具名不泄存在），照登记口径校验种类/https/URL
  不带凭证，本人同名具名拒绝、同值 unchanged，改动重置
  pending_verify、connected/key 恒 False、edits 照实增，
  落盘写失败整行回滚。媒体页逐源编辑表单、端点管理员
  专属审计只记结果不记名址，edit_is_verification 恒
  False。本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2748/2748。

- 本人设备登记（2026-12-29）：档位设备配额此前只有数字、
  无本人设备清单；own_devices 本人隔离至多10件，种类
  闭集七项、名本人唯一，坏值/同名具名拒绝、同名同类
  unchanged，照档位配额闸（入门2台达限具名），落盘
  user_settings 主人哈希白名单0600写失败回滚，by_kind
  闭合、篡改具名不编数，connected/verified/远程控制恒
  False、序列号/地址永不登记。设置页卡+表单、端点管理
  员专属审计不记名，隐私导出紧凑段/删除含本人设备。
  本地样本未部署，sellable=0、charging=false、真数
  0/118。verify 2758/2758。

- 本人MCP/API访问登记（2026-12-29）：会员MCP/API开关此前
  无本人访问清单，范围/到期/撤销无处核对；
  api_access_grants 本人隔离至多10件，范围闭集
  data_read/mcp_read/usage_read，预留 matrix_social/call/
  strategist_api 具名拒绝不开，到期只7/30/90天，坏值/
  同名具名拒绝、同态 unchanged、撤销重登与轮换 rotations
  照实增、轮换改范围具名拒绝。视图派生待签发/临期/过期/
  已撤销具名、计数闭合、篡改具名不编数，令牌值永不签发/
  不存/不回显，bus_verification_wired/scope_is_permission/
  registration_is_issuance 恒 False。落盘主人哈希白名单
  0600写失败回滚，设置页卡+表单、端点管理员专属审计不记
  标签，隐私导出紧凑段/删除含本人登记。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2769/2769。

- ERP工单已补附件元数据（2026-12-29补：工单此前无附件清单、
  证据文件只能备注口头提；种类闭集五项、每单至多10件、
  单件100MiB合计200MiB，名不带路径、可执行扩展名具名拒绝、
  可选sha256，同名同值 unchanged 异值具名、移除未知/已取消
  具名，落盘0600回滚，视图三态篡改具名计数闭合，筛选
  none/has/invalid、汇总/历史/克隆清/页表单/CSV同口径，
  端点管理员专属审计不记文件名，content_stored/upload_
  wired/download_wired/registration_is_storage 恒 False）。
  本地样本未部署，sellable=0、charging=false、真数0/118。
  verify 2781/2781。

- 三能力盲评人提名登记（2026-12-29）：盲评人未命名此前无处
  落；提名至多8件目标4名合格，专长/独立性闭集，主席/六弟/
  掌舵人/Gemini 具名排除，冲突已声明不计目标，同名同值
  unchanged 异值具名、撤回未知具名，视图三态计数闭合篡改
  具名不编就绪，落盘状态店白名单0600回滚，引擎页表+表单、
  端点管理员专属审计不记名，consent/appointed/
  nomination_is_appointment/blind_reviewers_named/
  budget_presented/run_ready 恒 False。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2790/2790。

- 三能力试行预算方案登记（2026-12-29）：预算上限此前只有
  硬编码、方案无处落；单方案登记/撤回，超上限具名
  trial_budget_over_cap_named 带 over_fields，坏值具名、
  同值 unchanged 改值 revisions 增，视图三态余量闭合篡改
  具名，落盘状态店白名单0600回滚，引擎页表单、端点管理员
  专属审计只记动作，budget_presented/approved/
  proposal_is_presentation/run_ready 恒 False、spent 恒0。
  本地样本未部署，sellable=0、charging=false、真数0/118。
  verify 2798/2798。

- 本人时区偏好+顶栏本人时钟（2026-12-29）：顶栏时区此前
  只有预览参数、页写死上海读数；本人隔离闭集八区，未设
  具名空不猜 IP/设备时区，坏区/坏动作具名、同值
  unchanged、篡改具名不编读数，落盘主人哈希白名单0600
  回滚，顶栏/设置页+API 本人时钟同口径，端点管理员专属
  审计只记状态，导出 timezone_own、删除清本人，
  timezone_guessed/ip/device/precise_location 恒 False。
  本地样本未部署，sellable=0、charging=false、真数0/118。
  verify 2810/2810。

- 本人无障碍偏好（2026-12-29）：无障碍契约有、本人设置
  此前无处落；五项闭集字号/对比度/动效/播报/焦点高亮
  本人隔离，闭集外/坏值具名、同值 unchanged、篡改具名
  不编计数，落盘主人哈希白名单0600回滚，设置页卡+表单/
  端点管理员专属审计只记计数、settings API 同口径，
  导出紧凑段只带非默认字段、删除清本人，
  device/os/skin_applied/preference_is_skin 恒 False。
  本地样本未部署，sellable=0、charging=false、真数0/118。
  verify 2821/2821。

- 教育计划区域前置派生（2026-12-29）：教育计划此前原样
  回显、种类×区域任意配、教学格冒充 pending_coverage；
  EDU_AREA_PREREQUISITES 四区照现况派生（P0未采集许可
  待签、商业候选 World Bank+UNESCO UIS、UNICEF 只内部
  参考、覆盖表未建、国家EMIS为零、教学格 OFF_RESERVED
  管理员同灰 lit=0），种类不配具名
  education_kind_area_mismatch 带 allowed_areas，坏行
  education_plan_invalid_named 篡改不编已采集，汇总计数
  闭合 summary_is_coverage/collection 恒 False，预览/
  payload/页汇总行+区域前置列同口径。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2831/2831。


- 矩阵第三方AI参与者登记（2026-12-29）：标身份/受限/可
  审计可移除此前只有契约文字、无登记面；至多20件，标签/
  厂商≤40字，圈 vendor/user、知识范围三闭集、限制三闭集，
  坏值具名、同值 unchanged、同名异值具名、移除未知具名，
  视图三态计数闭合篡改具名不编数，joined_total 恒0、
  registration_is_joining/enabled/key_stored/key_in_bus
  恒 False，落盘状态店白名单0600回滚、Key永不登记，
  矩阵页表+表单/端点管理员专属审计不记标签、payload
  同口径，open/invite/messages 仍403 OFF_RESERVED。
  本地样本未部署，sellable=0、charging=false、真数0/118。
  verify 2841/2841。


- ERP工单模板（2026-12-29）：克隆只能复制现存单、常用
  结构无处存；模板至多20件名≤40字唯一，字段照工单闭集
  校验、坏值具名，save 照字段或填 ticket_id 照单结构存，
  同值 unchanged、异值更新 revisions 增；apply 只拟
  draft（负责人/标签/子任务照模板、source_template
  留痕）仍须人工确认，uses 先落盘写失败回滚；视图三态
  计数闭合篡改具名，template_is_execution/auto_create/
  reminder_wired 恒 False，落盘状态店白名单0600回滚、
  期限/备注/附件/依赖不入模板，ERP页表+表单/端点管理员
  专属审计不记名、payload 同口径。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2853/2853。

- 两内部群群公告（2026-12-29）：置顶/投票/定时都有、
  常驻公告无处落无到期；每群至多一件文≤500字、ttl
  闭集0/1/7/30天，空/超长/坏ttl/未知群/非成员具名，
  同文同ttl unchanged、替换 revisions 增，清除只认
  设置人或掌舵人他人具名、空清 unchanged；视图三态
  named_empty/active/expired_named，过期具名正文不显
  不冒充现行，announcement_is_decision/realtime 恒
  False，落盘 v8（旧v1–v7兼容、坏件具名、0600回滚），
  群页公告行+表单/端点管理员专属审计不记正文、payload
  同口径，导出紧凑计数不带正文、删除 purge 含公告。
  本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2863/2863。

- 对话答案收藏保留（2026-12-29）：已完成答案确认即清、
  未确认7天过期清，有用答案无处保留；本人显式收藏至多
  20件，动作闭集 bookmark/unbookmark，他人具名
  dialogue_not_found 不泄存在、坏动作/非已完成具名、
  同态 unchanged、满额具名；收藏行不过TTL、收藏中 ack
  具名拦截、取消收藏恢复过期，逐件 retention_state
  bookmarked_retained_named/expires_named、收藏行不编
  倒计时，落盘旧行兼容坏行具名0600回滚，输入页表单+
  计数/端点管理员专属审计不记答案、payload 同口径，
  bookmark_is_engine 恒 False。本地样本未部署，
  sellable=0、charging=false、真数0/118。verify 2874/2874。

- 万物接口场景规则登记（2026-12-29）：单件预览外多手脚
  联动无处落、不可逆确认无处具名；场景至多20件名≤40字
  唯一，触发 manual/scheduled/event 闭集，步骤1–8件
  绑已登记端点，端点未知/已撤销/范围不足登记具名拒绝，
  坏值具名、同值 unchanged、同名异值具名、移除未知具名；
  视图 ready_pending_connection/blocked 派生（撤销/过期/
  坏窗/降权逐步骤具名）、不可逆 confirmation_required，
  计数闭合篡改具名不编数，executed_total 恒0、
  automation_wired/registration_is_execution 恒 False，
  落盘状态店新段 thing_scenes 白名单0600回滚，万物页表+
  表单/端点管理员专属审计不记名、payload 同口径。本地
  样本未部署，sellable=0、charging=false、真数0/118。
  verify 2884/2884。

- 本人右栏逐格自选图（2026-12-29）：右栏六格只有固定
  形状推荐与按线图类一份偏好、逐格自选无处落；六格×
  十二图闭集自选/重置，推荐由形状派生，未知格/图/坏
  动作具名、同态 unchanged，判定照会话档位管理员超集
  （free2/entry3/medium5/advanced6），锁格自选具名拒绝
  不解锁、降档旧选择保留 tier_locked_grey 不激活可重置
  清理，计数闭合篡改具名不编数，value/source 具名空，
  layout_is_permission/design_attached/
  production_source_connected 恒 False，落盘主人哈希
  白名单0600回滚、导出只带本人映射删设置同清，右栏页
  逐格表+表单/端点会话判定审计只记动作结果、payload
  own_slots 同口径。本地样本未部署，sellable=0、
  charging=false、真数0/118。verify 2895/2895。

- 本人最近访问面（2026-12-29）：钉面管已知的面、搜索管
  找面，刚去过的面无处回看；访问34面页面自动记至多12件
  去重置顶，只存面id+时刻、查询串永不入账，同面300秒内
  重访 unchanged、时钟倒退钳位，未知/坏动作具名，预留面
  标 reserved_grey_named 不激活，视图三态计数闭合篡改
  具名不编数，history_is_activation/reserved_openable/
  query_stored 恒 False，落盘主人哈希白名单0600回滚、
  导出包不带历史（防超8192字段闸）删设置同清，左栏页
  行+清除表单/端点管理员专属审计只记动作结果、payload
  同口径。本地样本未部署，sellable=0、charging=false、
  真数0/118。verify 2907/2907。

- 传统方式+AI客服（2026-12-29）：接现有 safety 面不新增面。
  文章解决常规、AI只核实实际状态处理例外不包揽全部客服；
  问题区左栏六大类+面板使用问题+支付问题两专栏、栏目下按
  具体面、栏目进入直达、跨栏目搜索，文章14件闭合；
  没解决交接包免重复，账号安全/资金异常/申诉直达AI，
  涉钱退款处罚不可逆人工批准、申诉永开；无此问题→新增
  待完善→AI核实→候选→审核发布对应栏目/面，未核实说法
  不当答案不自动发布；三入口（左栏底固定/栏目问号/
  总设置备用）同一问题区。正本/Wiki摘要见 REPORT 本节。
  本地样本未部署、AI引擎未接线，sellable=0、charging=false、
  真数0/118。verify 2921/2921。
