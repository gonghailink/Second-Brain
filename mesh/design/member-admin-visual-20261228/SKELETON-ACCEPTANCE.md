# 驾驶舱骨架验收包（供掌舵人亲看，2026-12-28）

判定口径：对照 `COCKPIT-BLUEPRINT.md` 逐项核。骨架六区已齐、
34 面归位闭合；这是**本地骨架样本**，未部署、贾维斯全息设计
未接入、对话引擎未接线。骨架验收过关不等于设计完成、不等于
上线。`sellable=0、charging=false、purchasable=false、
price=null`，真数 0/118（会员0/15、军师0/31、语义0/68、
备份0/4）未翻。

亲跑实数（2026-12-28 本包制作时主席线亲跑）：

- `python3 verify.py` 全量 **817/817 exit=0**，尾行
  `deployed=False sellable=0 charging=False`。
- 本地实起服务（PORT=8876）：`/health` 200、`/login` 200、
  未登录 `/cockpit/skeleton` 与 `/cockpit/skeleton/chat-mode`
  均 302 跳登录，登录墙在。
- 34 面实数：类计数 user12 / admin2 / internal17 / reserved3；
  系统计数 cockpit15 / membership8 / gw_bus6 / brain5，四系统
  无第五；左栏归位 browse7 / bookmarks5 / tools8 /
  extensions3 / account8 / settings3，闭合 34，未归位0、
  未知映射0、重复0。
- 挂载实数：34 面恰一挂载，ready_sample31 / reserved_grey3 /
  ready_production0，生产就绪态生产闸齐前不可达。
- 发布清单实物 30 件（app/verify + 骨架与底座模块），清单完整
  只等于本地包完整，不等于已部署。

## 一、六区逐项核（已齐）

| 区 | 图纸口径 | 实物 | 亲看路径 |
|---|---|---|---|
| 顶栏 | 八槽闭合：Nexus Prime中心/我的大脑/时钟/天气/连接/语言/锁屏/文字-AI脸切换；时区具名不猜；天气无核实源具名空不编造、旧标年龄；永不请求精确位置；摄像头指示灯不隐藏 | `skeleton_topbar.py` 6,550B `bf7e02ce…` | `/cockpit/skeleton/topbar` |
| 左栏 | 六大类闭合无第七类，34面全归位；徽标无核实源具名空不编未读数；预留灰显管理员同灰；折叠不藏切换按钮与指示灯 | `skeleton_left_rail.py` 7,262B `c198d10a…`，导航状态机 `skeleton_router.py` 5,479B `ba45c450…` | `/cockpit/skeleton/left-rail`、`/cockpit/skeleton/nav` |
| 中心舞台 | 六槽闭合无第七槽，中心大脑永不换；星云星是知识星点不是装饰环，无核实图谱星数具名空、样本标样本；主题四皮肤、玻璃/光强/旋转/星点四控制、减动效停旋转；显示设置一个总入口 | `skeleton_centre_stage.py` 10,251B `b9813d0d…` | `/cockpit/skeleton/centre-stage` |
| 右栏 | 六格两列三行无第七格；档位锁免费2/入门3/中级5/高级6、管理员超集六格，判定在会员系统、总线只核验 `can_use`；母体基础与用户自添加两类线图同等自选十二图、形状推荐写死；来源/新鲜度/八维判定色加文字必带，无核实源数值具名空；用户钥匙用户层、只查看不交易 | `skeleton_right_rail.py` 10,343B `919f8cce…` | `/cockpit/skeleton/right-rail` |
| 底部输入 | 自家大脑优先、默认私密、默认对象我的大脑；加号切换说话对象与附件；矩阵社交/通话预留灰显管理员同灰，麦克风未开启；34面关键词路由闭合，问答/搜索只登记待处理不编答案，审计不记私密原文 | `skeleton_input.py` 12,884B `51e2a57e…` | `/cockpit/skeleton/input` |
| 覆盖层 | 五件闭集：锁屏/不可逆确认/确认对话框/预留灰显通知/详情抽屉；一次至多一个模态、锁屏优先；锁屏不被 Esc/背景/取消关掉、只能重新鉴权且关摄像头撤同意；Esc 永是取消关闭并回焦；不可逆须打字确认加第二步；摄像头指示灯在覆盖层之上永不被覆盖 | `skeleton_overlay.py` 11,815B `5c809760…` | `/cockpit/skeleton/overlay` |

骨架总口：`cockpit_skeleton.py` 6,020B `bc6f9c90…`，
`/cockpit/skeleton` + `/api/cockpit/skeleton`，六区与 34 面
归位聚合，设计预览不落面、设计接入关死 403。

## 二、34 面归位表（左栏六大类）

- 浏览（7）：知识教学（预留灰显）`/teaching`、军师双势
  `/cockpit/junshi`、意义引擎 `/cockpit/meaning`、大脑
  `/cockpit/brain`、引擎三能力 `/cockpit/engines`、教育P0
  `/cockpit/education`、图纸导航总图 `/cockpit/blueprint`。
- 收藏记忆（5）：两内部群 `/cockpit/groups`、运行矩阵
  `/cockpit/runtime`、备份存储 `/cockpit/backup`、协同办公
  `/cockpit/office`、网盘云端办公 `/cockpit/cloud`。
- 数据工具（8）：数据类型 `/data-types`、线图两类
  `/cockpit/charts`、万物接口 `/cockpit/things`、ERP工单
  `/cockpit/erp`、数据炼金售卖部 `/cockpit/alchemy`、阿拉丁
  采集 `/cockpit/aladdin`、总线gw `/cockpit/bus`、许可三锁
  `/cockpit/licence`。
- 扩展商店（3）：矩阵社交（预留灰显）`/cockpit/matrix`、
  开发者市场 `/cockpit/market`、通话（预留灰显）
  `/cockpit/call`。
- 团队账号（8）：会员管理员 `/users`、驾驶舱内会员购买
  `/cockpit/membership`、个人中心设置 `/cockpit/settings`、
  安全合规 `/cockpit/safety`、会员注册
  `/cockpit/registration`、用户数据主权 `/cockpit/privacy`、
  找回密码 `/cockpit/password-reset`、邮箱验证
  `/cockpit/email-verification`。
- 设置显示（3）：媒体面 `/cockpit/media`、动态皮肤锁屏
  `/cockpit/appearance`、部署放行闸 `/cockpit/release`。

预留 3 面（知识教学/通话/矩阵社交）灰显不可激活，管理员同灰、
无覆盖层能开通；其余 31 面 ready_sample，只是本地样本就绪。

## 三、文字/AI脸切换 + 摄像头同意（已齐，骨架层）

- 一个切换按钮，默认文字对话，点切 AI脸动态对话、再点切回；
  AI脸在中心舞台、16 种表情闭集、中心大脑永不换。
  `skeleton_chat_mode.py` 6,967B `9b496cc2…`，
  `skeleton_ai_face.py` 7,500B `83dfbd9d…`，
  亲看 `/cockpit/skeleton/chat-mode`、`/cockpit/skeleton/ai-face`。
- **切换不等于摄像头同意**：眼睛=用户摄像头默认关闭，另行亲手
  同意并开启才本地预览；画面不上传/不录制/不存储/不做人脸
  识别，麦克风不开，指示灯常显永不隐藏；切回文字、退出、
  锁屏、页面隐藏、离线、故障自动关眼并撤销本会话同意。
  管理员不能替用户切换或同意。仅 AI脸/切换页放行
  `camera=(self)`，其余页面关摄像头，麦克风全站关。
- 缺口：对话引擎未接线，问答只登记待处理、不编答案；AI脸
  动态表情与全息皮肤未接入，页面只是骨架样本。

## 四、横切契约逐项核（已齐，骨架层）

| 项 | 口径 | 实物 / 亲看 |
|---|---|---|
| 权限 | 判定在会员系统、总线只核验 `can_use` 不双写；普通用户允许12面、内部19面灰显、预留3面灰显，升档不打开内部面；管理员超集31面无档位限制、右栏六格全开，预留同灰不绕过；总线与会员地址永不暴露给皮肤 | `skeleton_permissions.py` 7,110B `dd303374…`，`/cockpit/skeleton/permissions` |
| 挂载+生命周期 | 每面恰一挂载（区域/大类/页面/数据口/状态）；状态只能按具名事件合法迁移，非法具名拒绝不静默、不跳 loading；ready_production 不可达 | `skeleton_mounts.py` 7,081B `e585f8b4…`、`skeleton_lifecycle.py` 5,902B `1505234a…`，`/cockpit/skeleton/mounts`、`/cockpit/skeleton/lifecycle` |
| 事件信封+皮肤契约 | 皮肤只能发具名事件信封、九动作载荷白名单、密钥载荷具名拒绝、预览只算幂等指纹不执行、派发关死403；皮肤清单须恰覆盖六区/六大类/中心槽/右栏六格/34面/状态事件/权限/输入对象，缺项自创重复换中心露总线具名拒绝，接入关死403 | `skeleton_events.py` 11,985B `6965e395…`、`skeleton_skin_contract.py` 6,892B `0f9a1462…`，`/cockpit/skeleton/events`、`/cockpit/skeleton/skin-contract` |
| 响应式 | 手机240-640单栏/平板641-1024两栏/桌面1025-5120三栏连续无缝，六区每档全在，中心大脑与切换按钮每档可见，指示灯永不被布局隐藏，触控≥44px，无横向溢出；布局永不开摄像头 | `skeleton_responsive.py` 7,252B `072ff328…`，`/cockpit/skeleton/responsive` |
| 无障碍 | 六区地标、闭合焦点顺序、键盘全操作、焦点永远可见、Esc关闭回焦无陷阱；读屏名称与播报区写死，颜色永不单独编码、八维色必带文字，指示灯有文字有光并播报，切换 aria-pressed、预留 aria-disabled，减动效停旋转 | `skeleton_accessibility.py` 7,612B `a5ee814f…`，`/cockpit/skeleton/accessibility` |
| 多语言 | 12语言闭集默认英文、一个按钮切换，扩语言须主席落字；文案键闭集、缺译具名回退不静默、机器翻译具名标注；证据原文与语言标签永保留、翻译不冒充原文，查询原词译词并行、回答用用户语言 | `skeleton_i18n.py` 11,679B `380a4ca7…`，`/cockpit/skeleton/i18n`。骨架168条已译完；全界面文案未译完，不冒充完整 |
| 状态恢复 | 刷新只恢复白名单7字段；摄像头同意/开眼/会话/密码/钥匙/私密原文与画面永不恢复；角色档位每次由会员系统重判、快照不授权限；预留恢复仍灰显，锁屏恢复仍锁屏，过期快照具名回退 | `skeleton_restore.py` 7,633B `17b60e59…`，`/cockpit/skeleton/restore` |
| 故障隔离 | 单面/数据源/皮肤资产/摄像头/事件/权限核验故障只隔离故障处，其余33面与导航输入照常；故障具名不隐藏、旧数据不冒充新鲜；摄像头故障关眼撤同意回文字，权限核验失效不授权限，事件重试幂等 | `skeleton_fault.py` 7,218B `bfc6878d…`，`/cockpit/skeleton/fault` |
| 离线降级 | 在线/降级/离线具名不冒充实时；缓存只显带年龄旧 headline、过期具名空；会员判定不离线编造、未核验不放行付费深选；私密原文不排队不事后上传；离线关摄像头撤同意回文字 | `skeleton_offline.py` 7,390B `4bb2c396…`，`/cockpit/skeleton/offline` |

## 五、缺口（具名，不隐藏）

1. 贾维斯全息设计未接入：皮肤资产、动态手感、AI脸动态表情
   均未做，接入 POST 全部关死 403，等本验收 + 掌舵人亲看。
2. 对话引擎未接线：底部输入问答/搜索发送真登记待处理队列
   （2026-12-28补：有界幂等可取消、0600落盘可恢复；取消即清
   私密原文只留哈希墓碑、旧文件加载清扫、墓碑有界1000件；
   主人绑定只存哈希、幂等按主人隔离、跨主人取消不泄存在、
   旧无主行具名计数；待处理TTL 7天过期清扫转expired清原文
   只留哈希墓碑、墓碑有界1000件、过期取消/同键重发不复活；每主人待处理上限100件超额具名拒绝、取消释放名额，单主人填不满全局队列；主人待处理清单只列自己只显元数据不回显原文、页上逐件可取消，他人/旧无主不列；领取租约120秒单工人持有只存令牌哈希、租约过期回pending、失败重试上限3次转failed清原文、错令牌具名不泄存在；完成回写凭令牌恰一次清问题原文、主人清单只读自己答案、确认清答案只留哈希、未确认7天过期清答案，2026-12-28补）；队列健康已补可视化（2026-12-29补：status带最老待处理等待秒数与领取租约最早到期、无待处理具名空不编数、底部输入页七态全显卡住/失败可见、私密原文不入），
   引擎未接线答案恒空、不编答案；失败/过期终态已补主人
   可见（2026-12-29补：list_own terminal_items/by_state
   只列本人元数据原文已清、底部输入页终态区、隐私导出
   带终态计数，他人不列不泄存在），引擎仍未接线；
   领取租约已补心跳续期（2026-12-29补：凭令牌后半程才续、
   早心跳unchanged、续期上限10次超限具名、错令牌具名、
   落盘0600旧文件兼容，长答不被另一工人重复领取）；
   领取已补按主人公平轮转（2026-12-29补：活跃名次低者
   先、领取中占名次、同名次先到先得，后来主人首问不排
   在他人100件积压之后，旧无主逐件一桶），
   引擎仍未接线；已完成答案已补过期可见（2026-12-29补：
   主人清单逐件显 answer_expires_at/剩余秒数/24小时临期、
   清单与状态带临期计数与最早过期、无答案具名空不编数、
   他人不列、底部输入页/API同口径，未确认7天清答案不
   静默消失），引擎仍未接线；主人待处理配额已补可见
   （2026-12-29补：list_own pending_quota_own已用/剩余/
   百分比/ok·near_limit·at_limit只计本人、status匿名
   主人配额分布只计数不显身份、坏主人具名空、底部输入
   页/API同口径，撞上限前可见不只靠拒绝），引擎仍未接线。
3. 生产数据源未接：天气、左栏徽标、右栏图表数值、中心星云
   知识星数无核实观测一律具名空（None）；核实观测账已建
   （2026-12-28补：来源名+来源引用+观测时间+TTL入账、幂等、
   0600落盘、陈旧标年龄不冒充新鲜），左栏徽标/右栏图表/
   中心星数三区已接各自槽（2026-12-28补），顶栏天气槽
   已接观测账（2026-12-28补：weather_value 只认入账核实
   观测、无入账具名空、陈旧标年龄、页真渲染值/来源/年龄），
   只本地记账不抓取，生产数据源仍未接；观测历史已补管理员审计清单（2026-12-29补：最新先看、kind/state/q筛选、分页、坏值具名、非管理员具名空、幂等键摘要永不入，撤回凭id可查），生产数据源仍未接；观测来源已补汇总（2026-12-29补：history按筛选后全部行source_name+kind分组fresh/stale/retracted/撤回率/最新年龄、撤回陈旧多排前、计数闭合filtered_total、空集具名、非管理员具名空、顶栏页/API同口径），生产数据源仍未接；观测已补批量撤回（2026-12-29补：至多50件全有全无、任一件未知/已撤回整批具名拒绝applied_total=0、一次落盘0600写失败整批回滚、墓碑留同一原因、管理员专属端点审计只记计数、顶栏页批量表单），生产数据源仍未接；观测槽位已补新鲜到期可见（2026-12-29补：每槽ttl/expires_at/seconds_left/stale_seconds/1小时临期、具名空字段None不编数、slot_health四槽fresh/stale/empty计数闭合、最早新鲜到期、无新鲜具名空、顶栏页/API同口径，新鲜槽不静默变陈旧），生产数据源仍未接；顶栏天气城市已补
   用户自设（2026-12-29补：本人设置按主人哈希落盘0600、
   未设具名空不猜城市、set/clear闭集坏值具名、永不请求
   精确位置/定位、设了只存城市名不抓天气、隐私导出/删除
   含本人城市），天气源仍未接；顶栏时钟已补真读数（2026-12-28补：本地系统钟epoch按8具名时区换算、payload全读数、预览按所选时区、页真渲染，时区永不猜）；账满1000件淘汰
   陈旧非最新行保每类最新、全新鲜满具名拒绝（2026-12-28补）；
   错观测可撤回留墓碑、槽位回退上一件或具名空、同键不复活
   （2026-12-28补）；数据类型链状态（2026-12-28补）：19行逐行chain stages_done/blocked_at，桥接10行停bus_gw_production_not_connected、gap8行停bridge_missing_gap_row、military_spending(SIPRI)停license_blocked，supply_ready_rows=0，页真渲染blocked_at；gap9行已照登记册正本实名同步（seq/权威源/coverage/license_blocked，匿名gap行=0，卡数恒0不垫数，2026-12-28补）；sellable=0真数0/118未翻，生产总线未接不冒充供给；数据类型用户选择已补落盘（2026-12-28补：主人哈希0600、重启恢复、降档超配额具名不截断、备份/预检十四路），生产总线仍未接。知识教学权限已防冒充（2026-12-28补：档位只认会话、选择只认已存选择、请求自报 tier/selected 具名忽略、页删档位下拉），栏目仍OFF_RESERVED、供给仍未到。知识教学三维选择已补落盘（2026-12-28补：国家×年级×科目主人哈希0600、重启恢复、无查询恢复已存、显式查询胜已存、未知具名拒绝、备份/预检十四路），保存不等于开通、lit_cells=0。
4. 多语言：骨架文案键12语言×14键=168条已译完闭合
   （2026-12-28补完），34面名称12语言×34面=408条已译完
   闭合（2026-12-28补）；登录页正文12语言×9键=108条已译完真渲染（2026-12-28补，/login?lang= 切换、未知具名回退）；找回密码页正文12语言×14键=168条已译完真渲染（2026-12-28补，/forgot?lang= 切换、未知具名回退、POST回页保语言）；会员注册页正文12语言×16键=192条已译完真渲染（2026-12-28补，/register?lang= 切换、未知具名回退、POST回页保语言）；邮箱验证页正文12语言×17键=204条已译完真渲染（2026-12-28补，/verify-email?lang= 切换、未知具名回退、POST回页保语言）；知识教学页正文12语言×15键=180条已译完真渲染（2026-12-28补，/teaching?lang= 切换、未知具名回退、选择表单保语言，选项数据标签未译明标）；数据类型页正文12语言×19键=228条已译完真渲染（2026-12-28补，/data-types?lang= 切换、未知具名回退，行数据标签未译明标）；会员购买页正文12语言×19键=228条已译完真渲染（2026-12-28补，/cockpit/membership?lang= 切换、未知具名回退、表单保语言，档位数据标签未译明标）；个人中心设置页正文12语言×20键=240条已译完真渲染（2026-12-28补，/cockpit/settings?lang= 切换、未知具名回退、表单保语言，账号数据标签未译明标）；用户数据主权页正文12语言×16键=192条已译完真渲染（2026-12-28补，/cockpit/privacy?lang= 切换、未知具名回退、表单保语言，同意默认关/导出删除只登记口径不翻转）；安全合规页正文12语言×21键=252条已译完真渲染（2026-12-28补，/cockpit/safety?lang= 切换、未知具名回退、表单保语言，梯队/案件数据标签未译明标，一邮箱一账号/不养号/不接微信/申诉人工复核口径不翻转，处置/封禁/申诉裁决/部署关死）；两内部群页正文12语言×15键=180条已译完真渲染（2026-12-28补，/cockpit/groups?lang= 切换保mode、未知具名回退、表单保语言保模式，群/成员/消息数据标签未译明标，掌舵人可见可发/两兄弟同在/矩阵OFF_RESERVED分开/非实时口径不翻转）；线图页正文12语言×16键=192条已译完真渲染（2026-12-28补，/cockpit/charts?lang= 切换、未知具名回退、表单保语言，类别/数据集/图型/来源数据标签未译明标，两类自选十二图/判定色来源新鲜度/钥匙用户层不进总线/只查看不交易托管口径不翻转）；媒体页正文12语言×15键=180条已译完真渲染（2026-12-28补，/cockpit/media?lang= 切换、未知具名回退、表单保语言，种类/条目数据标签未译明标，地图本地标记不引外部瓦片/语音文本不开麦/通话OFF_RESERVED管理员同灰/钥匙用户层不进总线口径不翻转）；动态皮肤锁屏页正文12语言×18键=216条已译完真渲染（2026-12-28补，/cockpit/appearance?lang= 切换、未知具名回退、表单保语言，皮肤数据标签未译明标，中心大脑永不换/玻璃光旋转星点用户可调/锁屏可见每日解锁提醒/管理员超集同路口径不翻转）；矩阵社交页正文12语言×13键=156条已译完真渲染（2026-12-28补，/cockpit/matrix?lang= 切换、未知具名回退、开通按钮仍disabled，圈数据标签未译明标，OFF_RESERVED管理员同灰/默认关闭/自家大脑优先默认私密/自带Key用户层不进总线/第三方标身份受限可审计可移除口径不翻转）；通话预留页正文12语言×21键=252条已译完真渲染（2026-12-28补，/cockpit/call?lang= 切换、未知具名回退、表单保语言、开通按钮仍disabled，面/闸/计划数据标签未译明标，OFF_RESERVED管理员同灰/四闸0/4/不置备/LiveKit媒体器官/2分钟轮询不冒充真实时口径不翻转）；其余页面正文未译完，不冒充完整。
5. 预留 3 面（知识教学/通话/矩阵社交）OFF_RESERVED 灰显，
   开通闸未过，管理员同灰。
6. 本地样本数据：用户列表等为样本 5 用户，非生产实时数据；
   注册/找回/验证只登记待处理，不发邮件、不建正式账号。
   找回密码待处理已补落盘（2026-12-28补：哈希-only 0600、
   重启恢复、过期清扫、写失败不泄枚举），邮件投递仍未接。
   两内部群消息已补游标分页（2026-12-28补：默认最新50条、limit1-200、before翻旧不重不漏、坏参数具名，页明标共N显M），实时仍未接。
   两内部群消息已补落盘（2026-12-28补：有界1000条/群0600、
   重启恢复、损坏/符号链接具名、写失败回滚；幂等键重试不重复
   落账、同键异文具名冲突、只存键哈希、旧文件兼容），实时仍未接。
   隐私同意/导出/删除申请已补落盘（2026-12-28补：0600、
   重启恢复、损坏/符号链接具名、写失败回滚、同意默认关），
   生产导出/删除执行仍未接。
   登录锁定已补落盘（2026-12-28补：哈希键0600、重启恢复锁定、
   损坏具名、写失败内存锁定不放行），正式鉴权仍未接。
   邮箱验证限流已补落盘（2026-12-28补：哈希键0600、重启恢复
   限流、损坏/符号链接具名、写失败内存限流不放行），邮件投递仍未接。
   安全合规案件已补落盘（2026-12-28补：有界1000件0600、
   重启恢复、损坏/符号链接具名、写失败回滚），处置/封禁/
   申诉裁决仍关死。
   安全案件已补撤回（2026-12-28补：闭集原因清标题只留哈希
   墓碑、释放标题可重登记、已撤回具名不复活、payload只列
   pending带withdrawn_total），处置/封禁/申诉裁决仍关死。
   21面草稿登记已补统一落盘（2026-12-28补：图表源至放行计划
   21集合有界1000件/集合0600、重启恢复、损坏/符号链接具名、
   写失败回滚），各面生产接线/执行仍未接。
   持久层备份/预检已补齐十五路（2026-12-28补：找回/对话队列/
   观测账/群消息/隐私/登录锁定/邮箱验证限流/安全案件/草稿登记
   入清单，漏一路具名拒绝），备份四证仍0/4。
   未验证注册已补7天过期清扫（2026-12-28补：删记录释放邮箱
   清密码/令牌哈希、已验证待放行保留、过期重发不复活、写失败
   回滚具名），邮件投递/正式鉴权仍未接。
   注册+找回限流计数已补落盘（2026-12-28补：哈希键同既有
   0600文件、重启恢复限流、旧文件兼容、损坏具名、写失败
   内存限流不放行），邮件投递/正式鉴权仍未接。
   我的会话清单已补（2026-12-28补：设置页列本人全部登录只显
   哈希引用令牌不回显、逐处撤销/一键踢其它保当前、他人引用
   具名不泄存在），正式鉴权仍未接。
   两内部群消息已补本人撤回（2026-12-28补：只认发送者本人、
   清原文只留哈希墓碑、他人/已撤回/未知具名、同幂等键重发
   不复活、群页占位带撤回按钮），实时仍未接。
   隐私导出已补本地包生成（2026-12-28补：本人六段闭合
   local_sample JSON、content_sha256可复算、不含密码/令牌/
   BYO-Key/他人原文、他人具名不泄存在、审计只记结果），
   生产导出仍未接；本地删除已补执行（须先登记+再确认，只删本人本地数据留墓碑，production_deleted=False），生产删除仍未接。
   会员用户列表已补分页+排序（2026-12-28补：limit/offset不静默截断、sort闭集created/email/tier/storage_desc、API补status筛选与页一致、坏参数具名400、页翻页保筛选），生产实时数据仍未接。
   会员详情已选数据类型已接已存选择（2026-12-28补：详情页/API已存胜样本明标source、降档超配额具名不截断、supply_ready恒False），生产总线仍未接。
   管理员审计日志已补筛选+分页+JSON API（2026-12-28补：event/actor精确筛选、limit/offset分页最新在前不静默截断、坏参数具名400、/api/audit管理员专属未登录401），生产审计仍未接。
   管理员审计链已补即时复验（2026-12-28补：verify_now全链重算、落盘重读与内存逐件一致、篡改具名不隐藏、页/API明标chain_verify_now），生产审计仍未接。
   会员购买预览已防冒充（2026-12-28补：起始档只认会话档、请求自报from具名忽略、页删起始档下拉、applied恒False结账403），购买/收费仍关死。
   个人中心设置已按主人隔离（2026-12-28补：只显会话本人行、语言/称呼/BYO配置态按user_id隔离、未知用户具名不冒充管理员、BYO钥匙只校验即丢弃），正式鉴权仍未接。
   个人设置已按主人落盘（2026-12-28补：语言/称呼主人哈希0600、重启恢复、未触碰条目存其它偏好不抹掉、原始user_id不落盘、隐私导出取本人设置），正式鉴权仍未接。
   会话已补哈希落盘（2026-12-28补：令牌只存sha256哈希0600、重启恢复登录态、撤销落盘重启仍失效、损坏/符号链接具名、写失败内存照常具名、备份/预检十五路），正式鉴权仍未接。
   隐私本地删除已补漏个人设置+本人会话（2026-12-28补：语言/称呼/BYO配置态清回默认并落盘、写失败回滚具名，本人全部会话含当前撤销他人保留、删后须重新登录，counts明标），生产删除仍未接。
   隐私导出包已补本人会话段（2026-12-28补：六段→七段
   sessions_own，只哈希引用+时刻令牌永不入包、他人不入、
   撤销后不列，与删除含会话对齐），生产导出仍未接。
   公开页待处理清单已补隐私（2026-12-28补：/register、
   /forgot、/verify-email 公开页不枚举待处理邮箱、总数不显、
   pending_list_admin_only具名，管理员页/API保留全量），
   邮件投递/正式鉴权仍未接。
   21面草稿登记已补统一撤回（2026-12-28补：按title/name精确
   匹配一件移除、未知集合/空身份/未找到/多件同名具名拒绝不
   误删、撤回落盘0600写失败回滚、标题释放可重登记、端点
   管理员专属审计只记集合与结果），各面生产接线/执行仍未接。
   隐私本地删除已补漏待处理注册/找回记录（2026-12-28补：
   本人邮箱待处理注册/找回连密码/令牌哈希一并清、落盘0600
   写失败回滚具名、他人待处理保留、counts明标两路removed），
   生产删除仍未接。
   隐私已按主人隔离（2026-12-28补：每位已知用户自己的同意/
   导出/删除登记、管理员兼容旧店、非管理员哈希派生文件0600、
   未知具名不回退、非管理员导出群段具名空不带管理员元数据），
   生产导出/删除/正式鉴权仍未接。
   会员详情已接知识教学三维已存选择（2026-12-28补：详情页/API
   显已存国家×年级×科目、source/complete/persistence明标、
   无已存具名空不编样本、state=OFF_RESERVED、lit_cells=0），
   教学开通/供给仍未接。
   会员用户列表已补 CSV 导出（2026-12-28补：/users/export.csv
   管理员专属未登录401、筛选/排序同口径导出筛选后全部行、
   列含sample_data/deployed/sellable/charging明标无密码令牌、
   公式注入前缀、审计只记计数、页链接保筛选），
   生产实时数据仍未接。
   会员存储配额已补占比与临界状态（2026-12-28补：列表/详情/
   API/CSV同口径percent/remaining/state，ok/near_quota/at_quota/
   over_quota/unlimited闭集、无效具名，storage_summary按筛选后
   全部行汇总不被分页截断），生产实时用量仍未接。
   会员详情已补隐私状态可视化（2026-12-28补：详情页/API只显
   本人同意/导出/删除登记元数据计数与状态、admin_reads_raw_data
   =False、production_export/production_deleted恒False、未知
   用户具名不回退），生产导出/删除仍未接。
   会员期限/违规已补可视化（2026-12-28补：列表/详情/API/CSV
   同口径membership_term，状态闭集not_opened/no_expiry_recorded/
   active/expiring_soon/expired/invalid_expiry、违规clean/
   has_violations/invalid_violations，无到期具名不编日期、
   auto_renew恒False、term_summary按筛选后全部行汇总），
   生产实时期限/续费仍未接。
   会员详情已补登录安全状态可视化（2026-12-28补：详情页/API
   显活跃会话数/最近活动元数据、令牌与哈希引用不回显、锁定
   按来源邮箱哈希键不可按用户枚举具名、formal_auth_connected
   =False），正式鉴权仍未接。
   会员列表已补期限/存储/违规筛选（2026-12-28补：term/storage/
   violations三闭集筛选页/API/CSV同口径、坏值具名400、
   filtered_total与两summary按筛选后全部行汇总、页下拉与
   翻页/CSV链接保筛选），生产实时数据仍未接。
   会员列表已补档位/状态筛选闭集（2026-12-28补：档位四闭集、
   状态照LADDER五闭集clean/warned/restricted/suspended/banned，
   坏值具名invalid_tier/invalid_status页/API/CSV同口径400、
   filters带tier/status、页补status下拉保筛选），
   生产实时数据仍未接。
   会员列表已补筛选后汇总（2026-12-28补：filtered_summary按
   筛选后全部行汇总用户/管理员/档位/付费开通/状态不被分页
   截断，summary_scope明标全样本与筛选口径，页顶部筛选后
   标签），生产实时数据仍未接。
   两内部群消息已补关键词搜索（2026-12-29补：发送者+正文
   大小写不敏感、撤回原文永不命中、matched_count与游标按
   命中翻旧、坏查询具名、页表单保lang/mode、搜索词不入审计），
   实时仍未接。
   管理员审计已补时间列与时间范围筛选（2026-12-29补：页显
   CST时间列、since/until epoch闭区间筛选页/API同口径、坏值/
   倒置具名invalid_audit_time_range、下一页保筛选），
   生产审计仍未接。
   会员详情已补管理员撤销用户全部会话（2026-12-29补：
   POST /users/{id}/sessions/revoke-all 管理员专属、目标全部
   会话撤销落盘他人保留、本人具名拒绝防误锁、未知404、
   令牌不回显审计只记计数、详情页按钮），正式鉴权仍未接。
   待处理注册已补管理员驳回清理（2026-12-29补：POST
   /cockpit/registration/reject 管理员专属、只驳未验证待处理、
   已验证待放行具名拒绝不静默删、未知404、邮箱释放可重注册、
   审计不记邮箱、公开页无清单无按钮），正式鉴权/邮件仍未接。
   两内部群本人消息已补编辑（2026-12-29补：原地编辑原文只留
   哈希、edited_at/edit_count标记、他人/已撤回具名拒绝不复活、
   同幂等键重发原文认duplicate、落盘0600、审计不记正文），
   实时仍未接。
   两内部群消息已补置顶（2026-12-29补：pin/unpin闭集、payload
   pinned_messages/pinned_count、群页顶部置顶区+按钮、重复
   具名unchanged、撤回/purge清置顶已撤回不复活、落盘0600、
   审计不记正文），实时仍未接。
   会员详情已补管理员备注（2026-12-29补：POST
   /users/{id}/admin-note 管理员专属、set/clear闭集、空/超长/
   未知具名、哈希键存既有状态店0600写失败回滚、详情页/API
   同口径、admin_only永不进用户导出、审计不记正文），
   生产用户数据/正式鉴权仍未接。
   待处理找回已补管理员取消（2026-12-29补：POST
   /cockpit/password-reset/cancel 管理员专属、取消连令牌
   哈希作废、未知/坏邮箱具名、落盘0600写失败回滚、审计
   不记邮箱、公开/forgot无清单无按钮防枚举不变），
   邮件投递/正式鉴权仍未接。
   管理员审计已补 CSV 导出（2026-12-29补：/audit/export.csv
   管理员专属未登录401、筛选同口径导出筛选后全部行不被分页
   截断、列含prev_hash/hash全量链哈希可离线复验、公式注入
   前缀、页链接保筛选、导出入审计脱敏），生产审计仍未接。
   两内部群消息已补回复引用（2026-12-29补：同群
   reply_to_message_id校验、未知/跨群/已撤回具名拒绝、幂等
   同键须同目标、payload reply_to实时解析目标撤回只显状态
   原文不泄、群页引用行+逐条回复表单、落盘0600），
   实时仍未接。
   两内部群消息已补反应（2026-12-29补：闭集四表情本人
   切换只动自己、空集删键、闭集外/未知/已撤回具名拒绝、
   撤回/purge清反应、payload reactions+reaction_options、
   群页逐条按钮+计数、落盘0600），实时仍未接。
   两内部群已补未读/已读游标（2026-12-29补：每成员
   read_up_to_seq+unread_count、本人/已撤回不计未读、
   标已读端点坏游标/倒退/非成员具名拒绝、群页未读行+
   全部标为已读按钮、落盘v2 read_state0600兼容v1、
   审计不记正文），实时仍未接。
   左栏徽标已接两内部群本地未读（2026-12-29补：收藏记忆类
   badge=掌舵人日常+开发 unread 真数、本人/撤回不计、
   source=local_group_read_state明标本地样本、其余五大类
   无核实来源仍具名空、左栏页显总数与分项），
   生产徽标源/实时仍未接。
   左栏账号徽标已接本地待处理真数（2026-12-29补：团队账号
   类徽标=待处理注册两状态计一次+待处理找回+安全待复核+
   申诉待裁，管理员专属只显计数不显身份、非管理员
   named_empty_admin_only不显数防枚举，左栏页/API按会话
   主人同口径），生产徽标源/实时/正式鉴权仍未接。
   左栏数据工具徽标已接ERP期限真数（2026-12-29补：数据工具
   类徽标=ERP已逾期+今日到期+7天内临期每单只计一次、
   已取消/远期/无期限不计，管理员专属只显计数不显标题、
   非管理员named_empty_admin_only不显数，左栏页/API按会话
   主人同口径），提醒/生产徽标源/实时仍未接。
   ERP工单已补人工确认步（2026-12-29补：POST
   /cockpit/erp/confirm 管理员专属、draft→confirmed 落盘
   0600写失败回滚、确认后执行仍403关死、重复/未知/坏状态
   具名、ticket_summary草稿/已确认/已执行0、页逐件确认
   按钮、编号落盘高水位撤回不复用），执行/实时仍未接。
   ERP工单已补取消步（2026-12-29补：POST /cockpit/erp/cancel
   管理员专属、draft/confirmed→cancelled 落盘0600、原因闭集
   四项、重复/未知/坏原因具名、确认已取消具名拒绝、
   ticket_summary cancelled计数、页逐件取消按钮、取消后
   同标题可重拟新编号旧单留痕、执行仍403），执行/实时仍未接。
   ERP工单已补草稿编辑（2026-12-29补：POST /cockpit/erp/edit
   管理员专属、仅draft原地编辑标题/部门/优先级/档位/实时分级
   落盘0600、edited_by/at/edit_count、已确认/已取消具名拒绝、
   坏值/重名/无变更具名、页逐件编辑表单、审计不记标题、
   执行仍403），执行/实时仍未接。
   ERP工单已补指派负责人（2026-12-29补：POST
   /cockpit/erp/assign 管理员专属、负责人闭集掌舵人/
   DeepRhys/六弟、draft/confirmed指派/改派/取消指派落盘
   0600、assigned_by/at、已取消/闭集外/无变更具名拒绝、
   ticket_summary assigned/unassigned、页负责人列+逐件
   表单、审计不记标题、执行仍403），执行/实时仍未接。
   ERP工单已补期限/逾期派生（2026-12-29补：POST
   /cockpit/erp/due 管理员专属、draft/confirmed设/改/清
   期限落盘0600、已取消/坏日期/无变更具名拒绝、due_view
   闭集no_due_date/overdue/due_today/due_soon/scheduled/
   invalid/cancelled、汇总overdue/due_soon/no_due_date、
   页期限列+逐件表单、审计不记标题、reminder_wired恒
   False），提醒/执行/实时仍未接。
   教育P0许可路线已纠正（2026-12-29补：UNICEF 6/6流
   CC BY-NC仅内部参考不进商业供给、commercial_use恒False，
   商业P0路线World Bank+UNESCO UIS候选且许可pending明标，
   unicef_commercial_use计划具名禁止、预览路线带许可标签、
   教育页P0表加许可/路线角色列），P0采集/全球覆盖仍未接。
   备份盘点快照已补新鲜度派生（2026-12-29补：快照日
   2026-12-28具名、inventory_age_days按CST当日派生、
   r2_lag_days只认快照内仓/R2日期差、跨日
   inventory_snapshot_stale_recheck_required现况未知
   不假设新包已传/未传、未来/坏日期具名、页/API/驾驶舱面
   同口径），盘点复查/补传回读/四证仍未接。
   数据类型链总线状态已纠正（2026-12-29补：桥接10行
   blocked_at=membership_supply_not_wired、bus_gw_deployed
   =True照LIUDI036回执主席未独立复测、supply_wired=False/
   membership_switched=False/charging_opened=False，
   supply_ready_rows恒0），供给接线/会员切换仍未接。
   总线面部署状态已纠正（2026-12-29补：gw代理2026-12-28晚
   已部署mesh-v1 3a5ef4a6、208件积压/6绑定/根200/无key401
   照LIUDI036回执明标evidence、主席未独立复测，admin未部署/
   health六自测未逐项/真token核验欠账具名，推仓CF指挥官
   操作不弹卡，收费未开），会员切换/首次收费仍未接。
   书办计数已纠正268→290（2026-12-29补：照日结2026-12-28
   23:40昨日268闭合0+今日新22硬17待裁5、entry_events 0，
   大脑/图纸/驾驶舱聚合面同口径290/0带构成证据标签），
   脑写阻断仍未接。
   阿拉丁tick观测快照已补新鲜度（2026-12-29补：照2026-12-28
   22:28哨兵亲读workflow active/运行0/应到6 tick全缺席/停滞
   约8.2h/根因未证带证据标签、23:13观察结果未入面、过观察点
   现况未知须复查不假设恢复或停滞、再缺累计7只读查schedule+
   备CF主触发、不手动dispatch冒充，页/API/驾驶舱聚合面
   同口径），tick现况复查/CF主触发/首跑销账仍未接。
   许可A7签批状态已纠正（2026-12-29补：CMD036 A7证据
   落卡2b87dd87f签批生效、openalex单独hold、C2 share-alike
   不签维持hold，许可页/API/驾驶舱聚合面同口径，签批
   不等于可卖/点火），三锁0/19/点火/首抓仍未接。
   网盘云端办公面亲验快照已纠正（2026-12-29补：2026-12-28晚
   工作台/网盘登录亲验、六按钮手机3x2、页眉真时间、每小时
   摘要同步CMD034不恢复2分钟、gw网盘工具list亲测、源路径
   具名、快照非现况跨日须复查、聊天投递主席未亲测具名，
   页/API/驾驶舱聚合面同口径），现况复查/聊天投递仍未接。
   安全案件已补人工复核结论（2026-12-29补：POST
   /cockpit/safety/cases/review 管理员专属、结论闭集
   needs_more_evidence/no_violation_found/escalate_to_
   helmsman、pending→reviewed落盘0600、已复核不许撤回、
   payload/页/聚合面汇总、审计不记标题、处置与申诉裁决
   仍403），正式鉴权/处置仍未接。
   ERP工单已补筛选（2026-12-29补：状态/负责人/期限三闭集
   筛选页/API同口径、坏值具名invalid_erp_filter_*回400、
   filtered_total/filtered_summary按筛选后汇总与全量
   ticket_summary分开、页表单保选中），执行/提醒/实时仍未接。
   两内部群已补@提及（2026-12-29补：闭集掌舵人/DeepRhys/
   六弟照正文派生不另存、@DeepRhysX/闭集外不认、编辑撤回
   清提及、mentioned_unread_count与未读分开、徽标提及汇总、
   mention_notification_wired恒False），提及通知/实时仍未接。
   ERP工单已补进度备注（2026-12-29补：POST
   /cockpit/erp/note管理员专属、draft/confirmed可记
   cancelled具名拒绝、单条≤500字每单≤50条落盘0600、
   汇总notes_total/with_notes、页备注列+逐件表单、审计
   不记正文、realtime_synced恒False），执行/提醒/实时
   仍未接。
   BYO-Key已补断开（2026-12-29补：POST
   /cockpit/settings/byo-key/disconnect只清本人配置态、
   他人/语言/称呼/会话不动、未配置具名unchanged、设置页
   已配置才显按钮未配置具名空、审计不记钥匙、key_stored/
   bus恒False），生产钥匙托管/正式鉴权仍未接。
   外观/锁屏已按主人隔离（2026-12-29补：皮肤/玻璃/光/旋转/
   星点/提醒/锁屏每人一份不串写不全员锁、非管理员主人哈希
   落盘0600锁屏会话级不落盘、外观面/API/驾驶舱入口/聚合面/
   中心舞台按会话主人、隐私导出/删除含本人外观），
   皮肤资产/正式鉴权仍未接。
   ERP工单已补关键词搜索（2026-12-29补：q≤100字编号/标题/
   部门/负责人/备注大小写不敏感、与状态/负责人/期限筛选
   组合页/API同口径、超长具名invalid_erp_search_query回400、
   页表单保值、审计不记搜索词、执行仍403），
   执行/提醒/实时仍未接。
   安全案件已补申诉登记（2026-12-29补：仅reviewed可登记、
   理由闭集四项、appeal_pending落盘0600、未复核/重复/闭集
   外具名、payload/页/聚合面汇总、审计不记标题、裁决与
   处置仍403），正式鉴权/申诉裁决仍未接。
   线图/媒体偏好已按主人隔离（2026-12-29补：自选图与媒体
   种类/音量/静音每人一份不串写、非管理员主人哈希落盘0600
   旧文件兼容、线图/媒体页/API/驾驶舱聚合面按会话主人、
   隐私导出/删除含本人偏好），生产数据源/媒体源仍未接。
   隐私删除已补群足迹闭合（2026-12-29补：purge一次清本人
   原文+他人行本人反应+本人置顶+本人已读游标，他人保留，
   写失败行与游标一并回滚具名，删除counts带三路removed；
   导出group_messages_own带reactions_given_total/
   pins_made_total/read_cursors_own只计数不带原文、非管理员
   具名空），生产删除/正式鉴权仍未接。
   安全页已补已复核/申诉行可视化（2026-12-29补：页加
   reviewed_cases/appeal_cases两只读表显结论/理由/状态、
   空集具名reviewed_empty/appeal_empty、撤回标题不上页，
   与payload同口径），处置/申诉裁决/正式鉴权仍未接。
   安全申诉已补撤回（2026-12-29补：POST
   /cockpit/safety/cases/appeal-withdraw 管理员专属、原因
   闭集四项、只撤appeal_pending保复核结论留痕计数、可
   重新登记、无待裁/未知/闭集外具名、落盘0600、审计
   不记标题），申诉裁决/处置/正式鉴权仍未接。
   已验证待放行注册已补管理员驳回（2026-12-29补：POST
   /cockpit/registration/reject-verified 管理员专属、原因
   闭集四项、未验证/未知/闭集外具名拒绝、邮箱释放可
   重注册、落盘0600写失败回滚、审计只记原因不记邮箱、
   公开页无表单不显邮箱，原驳未验证路径驳已验证仍具名
   拒绝不静默删），账号激活/邮件/正式鉴权仍未接。
   21面草稿登记已补统一管理页（2026-12-29补：GET
   /cockpit/drafts 与 /api/cockpit/drafts 管理员专属未登录
   401、21集合计数+title/name身份清单逐件撤回表单、同名
   多件ambiguous无按钮、无title/name具名计数不编身份、
   其它字段不入、HTML撤回302回页、审计只记集合与结果），
   各面生产接线/执行仍未接。
   草稿管理入口已接驾驶舱聚合面（2026-12-29补：
   admin_tools.drafts 管理员显21集合真数汇总+页入口链接、
   身份正文不入聚合面，非管理员named_empty_admin_only
   计数全None不泄规模），各面生产接线/执行仍未接。
   草稿管理页已补搜索/集合筛选（2026-12-29补：q按集合名/
   title/name身份大小写不敏感、正文永不参与不入审计、
   collection限21闭集坏值具名400页/API同口径、筛选后汇总
   与全量分开、无命中具名空、页表单保筛选），
   各面生产接线/执行仍未接。
   持久备份已补隐私派生文件（2026-12-29补：非管理员隐私
   哈希派生登记一并入备、条目只记哈希不记邮箱/路径、
   松权限/坏JSON具名、旧十五路备份仍可校验、恢复预览
   带派生目标仍不执行），备份四证/真恢复仍未接。
   放行预检已对齐备份口径（2026-12-29补：十五路基文件
   符号链接具名拒绝、隐私派生文件逐件核符号链接/0600/
   JSON对象卡点只记种类哈希路径不入、放行页/API带派生
   总数无路径具名None），备份四证/真恢复/部署仍未接。
   数据类型已补已选人数汇总（2026-12-29补：已知样本用户
   逐人同口径计数、19行selected/saved/sample+分档+超配额
   人数、只计数不给身份、未知主人不冒充计入、gap行恒0，
   页/API同口径），生产用户选择/供给接线仍未接。
   知识教学已补需求汇总（2026-12-29补：管理员专属
   selection_summary 国家16/年级10/科目9分布+完整格热门、
   saved/complete/partial分开、只计数不给身份、未知主人
   不冒充计入、非管理员named_empty_admin_only计数全None，
   教学页/API同口径），教学开通/供给仍未接。
   ERP工单已补 CSV 导出（2026-12-29补：GET
   /cockpit/erp/export.csv 管理员专属未登录401、与状态/
   负责人/期限/关键词筛选同口径导出筛选后全部行含备注与
   期限派生、executed/sample_data/deployed/sellable/
   charging明标、公式注入前缀、坏筛选具名400、页链接
   保筛选、审计只记计数键不记标题/搜索词），
   执行/提醒/实时仍未接。
   隐私导出包已补复验（2026-12-29补：POST
   /cockpit/privacy/export-package/verify 管理员专属、
   七段结构+content_sha256复算、篡改/缺哈希/密钥字段/
   坏JSON/超2MB具名拒绝、不回显包内容与主人邮箱、
   审计不记包文、隐私页粘贴复验表单），生产导出仍未接。
   安全队列已补健康可视化（2026-12-29补：queue_health
   待复核/申诉待裁最老等待+超7天陈旧+age_unknown旧行+
   无待处理具名空，页/API同口径，只读不处置不裁决），
   处置/申诉裁决/正式鉴权仍未接。
   管理员审计已补关键词搜索（2026-12-29补：q大小写不敏感
   子串搜事件/详情/操作者、详情已脱敏、超100字具名
   invalid_audit_search_query、页/API/CSV同口径、页表单/
   翻页/导出链接保q、搜索词不入审计链），生产审计仍未接。
   会员列表已补管理员备注可见+筛选（2026-12-29补：
   note=with_note/without_note闭集页/API/CSV同口径、坏值
   具名invalid_note、行只显admin_note_present/更新时刻、
   页有/无备注列与下拉保筛选、CSV加admin_note_present列、
   备注正文永不入列表/CSV/用户导出），生产用户数据/
   正式鉴权仍未接。
   21面草稿登记已补统一改名（2026-12-29补：POST
   /cockpit/drafts/rename 管理员专属、按title/name精确
   恰一件原地改身份其它字段不动、未知/空新名/无变更/
   未找到/同名多件/新名占用具名拒绝、落盘0600写失败
   回滚、管理页逐件改名表单、审计不记标题），
   各面生产接线/执行仍未接。
   草稿同名多件已补按序号处置（2026-12-29补：occurrence
   按登记顺序1起精确选一件逐件撤回/改名、无序号仍
   ambiguous具名拒绝不误删、坏序号/越界具名带matches、
   payload带occurrences/disambiguable、管理页逐件表单
   正文不入、审计不记标题、落盘0600），
   各面生产接线/执行仍未接。
   ERP负责人工作量已补汇总（2026-12-29补：
   assignee_workload闭集三人+未指派逐桶待办/草稿/已确认/
   逾期/临期/无期限、已取消不计待办、计数闭合、筛选后
   filtered_assignee_workload同口径、页工作量行），
   执行/提醒/实时仍未接。
   账号待处理三队列已补健康汇总（2026-12-29补：
   account_pending_queue_health 注册未验证/已验证待放行
   同店拆分不双计/密码找回逐队列总数+最老等待+24小时
   临期、已验证无TTL具名None、只计数不给身份、三payload
   管理员专属公开恒None、注册管理员页汇总行，只读不
   放行/驳回/发信），账号激活/邮件/正式鉴权仍未接。
   21面草稿登记已补 CSV 导出（2026-12-29补：与搜索/筛选
   同口径只导身份清单正文永不入、无身份具名一行、公式
   注入引号前缀、管理员专属未登录401坏筛选具名400、页
   链接保筛选、审计只记计数不记标题/搜索词），各面生产
   接线/执行仍未接。
   ERP工单已补克隆为新草稿（2026-12-29补：复制部门/
   优先级/档位/实时分级+负责人、状态回draft期限备注确认
   痕迹全清、新编号高水位、source_ticket_id留源、空标题
   自动副本递增、重名/超长/未知具名拒绝、管理员专属页
   逐件表单、审计只记源编号），执行/提醒/实时仍未接。
   两内部群消息已补跨群转发（2026-12-29补：日常↔开发
   复制正文留forwarded_from出处+转发人/时刻落盘0600、
   同源同目标重复具名duplicate不落账、副本/源已撤回
   具名不复活不转发、同群/未知具名拒绝、隐私purge原
   发送者连带清副本、群页逐条转发按钮副本显出处、审计
   不记正文），实时仍未接。
   两内部群消息已补本人收藏（2026-12-29补：置顶全群共享、
   收藏每成员一份上限200本人专属不共享、收藏/取消幂等、
   已撤回新收藏具名拒绝且清单只显状态不泄原文、落盘v3
   兼容v1/v2旧文件0600写失败回滚、群页逐条按钮+我的收藏
   清单、隐私导出计数删除purge连带清、审计不记正文），
   实时仍未接。
   安全待复核已补筛选（2026-12-29补：priority/reviewer含
   unassigned/category/kind四闭集组合、坏值具名
   invalid_safety_filter_*页/API同回400、payload带
   filtered_cases/filtered_total、安全页表单保值显筛选后行，
   只看不处置），处置/申诉裁决/正式鉴权仍未接。
7. 母舰侧既有卡点未翻：三锁 0/19、备份四证 0/4、embedding
   DEGRADED 书办290/0、语义盲测未过，真数 0/118。

## 六、生产六闸（0/6 全未过）

1. 掌舵人放行 —— 未放行。
2. 驾驶舱完成掌舵人亲看 —— 本包即亲看件，亲看未发生。
3. 正式鉴权 —— 未切换（本地演示登录只是样本）。
4. 生产实时回读 —— 未接（适配器三闸默认关、零请求）。
5. 法律复核 —— 未过。
6. 首次收费放行 —— 未放行，charging=false。

六闸齐 + 掌舵人放行前：不部署、不收费、不冒充上线；
会员只在驾驶舱内购买、会员地址永不暴露、总线永不暴露、
判定不回总线、不双写，回滚开关 `MEMBERSHIP_JUDGE=bus|membership`。

## 七、本地启动与亲看路径

```bash
cd ~/workspace/brain-maintenance/member-admin-visual-20261228
python3 verify.py        # 全量 817/817
python3 app.py           # http://127.0.0.1:8765/login
```

登录用 README 里的本地演示账号（仅本地样本，生产须换正式
鉴权）。亲看顺序：

1. `/cockpit/skeleton` 骨架总口：六区、34面归位、右栏档位锁。
2. `/cockpit/skeleton/chat-mode` 一个按钮文字⇄AI脸；不勾同意
   开不了眼，勾同意开眼只本地预览，切回文字自动关眼。
3. `/cockpit/skeleton/topbar`、`/left-rail`、`/centre-stage`、
   `/right-rail`、`/input`、`/overlay` 六区逐区看。
4. `/cockpit/skeleton/nav`、`/mounts`、`/lifecycle`、
   `/permissions` 归位、挂载、状态、权限闭合。
5. `/cockpit/skeleton/responsive`、`/accessibility`、`/i18n`、
   `/restore`、`/fault`、`/offline` 横切契约。
6. `/cockpit/blueprint` 图纸导航总图、`/cockpit/release`
   生产六闸 0/6 与 30 件实物清单。
7. `/users` 会员管理员用户列表（样本），`/data-types`
   数据类型与档位配额，`/teaching` 知识教学预留灰显。

每页都有对应 `/api/...` JSON 同数据可核。看完判定只有三选一：
骨架过 / 不过 / 待补；过也只是骨架过，设计接入与部署仍等
掌舵人令与生产六闸。
   安全案件已补优先级分诊（2026-12-29补：low/normal/high/
   urgent闭集未设默认normal、待复核urgent先同级先登记先、
   POST /cockpit/safety/cases/priority管理员专属、闭集外/
   未知/已撤回具名、同级unchanged、priority_summary逐级
   计数、页priority列+表单、落盘0600、审计不记标题，
   priority_is_enforcement恒False），
   处置/申诉裁决/正式鉴权仍未接。
   安全案件已补复核负责人指派（2026-12-29补：掌舵人/
   DeepRhys/六弟闭集、pending指派/改派/取消指派、POST
   /cockpit/safety/cases/reviewer管理员专属、闭集外/未知/
   已撤回/已复核具名、同人unchanged、reviewer_summary
   逐人+unassigned计数、urgent_unassigned_total紧急无主
   单独计数、页reviewer列+表单、落盘0600、审计不记标题，
   reviewer_is_enforcement恒False），
   处置/申诉裁决/正式鉴权仍未接。
   安全待复核已补 CSV 导出（2026-12-29补：GET
   /cockpit/safety/export.csv 管理员专属未登录401、与四
   闭集筛选同口径导出筛选后全部待复核行、列含优先级/
   负责人/登记时刻与 enforced/account_actioned/sample/
   deployed/sellable/charging 明标、公式注入前缀、坏筛选
   具名400、页链接保筛选、审计只记计数不记标题），
   处置/申诉裁决/正式鉴权仍未接。
   两内部群已补提及我的未读清单（2026-12-29补：掌舵人
   mentioned_unread_own 最旧先看、上限50条带total/has_more、
   自己消息与已撤回不入、与mentioned_unread_count同口径、
   无提及具名named_empty_no_mentioned_unread、群页清单+
   API同口径），提及通知/实时仍未接。
   ERP工单已补前置依赖（2026-12-29补：depends_on只draft可
   设/改/清、自依赖/成环/未知/已取消前置具名拒绝、
   dependency_view派生none/confirmed/blocked/missing、
   前置未确认confirm具名拦截、summary带
   blocked_by_dependency、克隆清依赖、页列+表单、管理员
   端点审计只记编号），执行/提醒/实时仍未接。
   ERP依赖已补筛选+CSV列（2026-12-29补：dependency闭集
   none/confirmed/blocked聚合三堵态/三精确态页/API/CSV
   同口径、坏值具名invalid_erp_filter_dependency、页下拉
   导出链接保筛选、CSV加depends_on/dependency_state/
   confirmable列），执行/提醒/实时仍未接。
   ERP已确认已补退回草稿（2026-12-29补：confirmed→draft
   清确认痕迹留reopen_reason/count、保留编号备注负责人期限、
   下游已确认具名erp_ticket_has_confirmed_downstream拒绝
   防链断、草稿下游转blocked、draft/cancelled/未知/坏原因
   具名不复活、页表单+管理员端点审计只记编号），
   执行/提醒/实时仍未接。
   两内部群已补本人消息草稿（2026-12-29补：每成员每群一份
   本人专属未发送、刷新不丢、发送同文自动清异文不误清、
   空文清除同文unchanged、超长/未知具名、落盘v4兼容
   v1/v2/v3旧文件0600写失败回滚、群页预填+保存/清除表单、
   POST draft管理员专属审计不记正文、隐私purge连带清带
   group_drafts_removed计数），实时仍未接。
   对话终态已补主人确认清除（2026-12-29补：本人
   failed/expired 转 dismissed 墓碑清出终态清单、哈希与
   幂等保留同键不复活、他人具名不泄存在、待处理具名
   dialogue_state_not_dismissable、重复 unchanged、status
   带 dismissed_total、底部输入页逐件表单+管理员端点审计
   只记 previous_state、落盘0600），引擎仍未接线。
   两内部群已补话题串视图（2026-12-29补：直接回复最旧先看
   上限200、嵌套只计数 reply_count、已撤回回复/原消息具名
   状态原文不泄、无回复 named_empty_no_replies、未知具名、
   坏参数 invalid_thread_params、群页话题串链接+区、API
   thread 同口径），实时仍未接。
   ERP已补优先级/部门筛选（2026-12-29补：priority/department
   闭集精确与状态/负责人/期限/依赖/关键词组合，坏值具名
   invalid_erp_filter_priority/department页/API/CSV同400，
   filters/filter_options带两项、页下拉导出链接保筛选），
   执行/提醒/实时仍未接。
   ERP已补闭集标签（2026-12-29补：阻塞/待核实/周期单/跨系统/
   需亲看每单至多3个扩集须主席落字、draft/confirmed设改清
   已取消具名、闭集外/重复/超上限具名不落盘、tag筛选含
   untagged坏值具名invalid_erp_filter_tag页/API/CSV同口径、
   tag_counts/untagged_total、CSV tags列、克隆复制标签、
   页标签列+下拉+表单+计数行、POST tags管理员专属审计只记
   编号结果标签数），执行/提醒/实时仍未接。
   安全待复核已补复核期限（2026-12-29补：pending设/改/清
   review_due_date、due_view逾期/今日/临期/已排期/无期限具名
   不编数、due_summary五态闭合、页列表单+CSV列+管理员端点
   审计只记日期、落盘0600旧文件兼容），处置/申诉裁决仍关死。
   安全待复核已补期限筛选（2026-12-29补：due五态+
   invalid_due_date闭集与优先级/负责人/类别/种类组合、
   坏值具名invalid_safety_filter_due页/API/CSV同400、
   页due输入+导出链接保筛选、payload带filter_due_states），
   处置/申诉裁决仍关死。
   ERP已补子任务清单（2026-12-29补：每单至多20项标题至多
   100字、add/done/undone/remove闭集、draft/confirmed可改
   已取消具名、重复/超上限/未知项具名不落盘、进度派生无项
   具名空百分比None不编数、克隆复制标题重置完成态、页清单
   列+表单+计数行、CSV五列、搜索含子任务标题、管理员端点
   审计只记编号动作结果总数），执行/提醒/实时仍未接。
   ERP子任务已补清单筛选（2026-12-29补：checklist闭集
   no_checklist/in_progress/all_done与既有筛选组合、坏值
   具名invalid_erp_filter_checklist页/API/CSV同400、payload
   带checklist_counts三态闭合、页子任务下拉+导出链接保
   筛选），执行/提醒/实时仍未接。
   ERP子任务已补未完成确认闸（2026-12-29补：open/坏项>0
   人工确认具名erp_ticket_checklist_incomplete拦截带计数、
   覆写原因闭集steps_after_confirm/checklist_not_required/
   urgent_confirm才放行落覆写留痕、坏原因具名、退回草稿
   清覆写、无清单/全完成照常确认、页覆写下拉、审计只记
   编号结果override），执行/提醒/实时仍未接。
   ERP已补历史时间线（2026-12-29补：erp_history_view照现有
   时间戳派生确认/退回/取消/编辑/指派/期限/备注/子任务完成
   先后，重复动作明标last_only、坏时间戳跳过、旧单无创建
   时间具名incomplete不编造、无痕迹具名空、payload/页历史
   列/CSV history列同口径），执行/提醒/实时仍未接。
   ERP已补工单排序（2026-12-29补：ERP_SORTS闭集
   registered/priority/due、urgent/逾期先无期限垫后、
   坏值具名invalid_erp_sort页/API/CSV同400、页排序下拉+
   导出链接保sort、sort_is_execution恒False），
   执行/提醒/实时仍未接。
   ERP已补工单分页（2026-12-29补：limit1-200/offset>=0
   opt-in默认全量、坏值具名invalid_erp_pagination页/API
   同400、pagination带returned/filtered/has_more/
   next/prev_offset、汇总仍全筛选口径、CSV仍导出全部、
   页每页/偏移输入+上/下一页链接保筛选），
   执行/提醒/实时仍未接。
   安全待复核已补关键词搜索（2026-12-29补：q大小写不敏感
   搜标题/编号/类别/种类/负责人与五闭集组合、超100字具名
   invalid_safety_search_query页/API/CSV同400、payload带
   search_query/search_fields、页q输入+导出链接保q、审计
   不记搜索词、search_is_enforcement恒False），
   处置/申诉裁决/正式鉴权仍未接。
   安全待复核已补分页（2026-12-29补：limit1-200/offset>=0
   opt-in默认全量、坏值具名invalid_safety_pagination页/API
   同400、filtered_total全筛选口径、pagination带returned/
   has_more/next/prev_offset、页上/下一页链接保筛选、CSV
   忽略分页导出全部），处置/申诉裁决/正式鉴权仍未接。
   安全待复核已补批量指派负责人（2026-12-29补：至多50件
   全有全无、任一件未知/已撤回/非待复核整批具名
   safety_bulk_invalid_cases不半批生效、空/重复/超上限/
   闭集外具名、同人unchanged、写失败整批回滚落盘0600、
   POST reviewer-bulk管理员专属审计只记计数、页批量表单），
   处置/申诉裁决/正式鉴权仍未接。
   ERP工单已补批量指派负责人（2026-12-29补：至多50件
   全有全无、任一件未知/已取消整批具名
   erp_bulk_invalid_tickets不半批生效、空/重复编号/超上限/
   闭集外具名、同人unchanged、草稿店批量更新一次落盘写
   失败整批回滚0600、POST assign-bulk管理员专属审计只记
   计数、页批量表单、bulk_is_execution恒False），
   执行/提醒/实时仍未接。
   ERP工单已补批量人工确认（2026-12-29补：至多50件
   全有全无、任一件未知/已取消/依赖未确认/子任务未完成
   整批具名erp_bulk_invalid_tickets不半批生效、已确认计
   unchanged、批量不许子任务覆写bulk_override_allowed=False、
   同批前置随批确认、空/重复/超上限具名、一次落盘写失败
   整批回滚、POST confirm-bulk管理员专属审计只记计数、
   页批量确认表单），执行/提醒/实时仍未接。
   隐私同意已补变更历史（2026-12-29补：grant/revoke逐次
   入账seq/changed_at、同值unchanged不入、有界1000件账满
   淘汰最旧撤销永不被挡截断明标、空账具名
   named_empty_no_consent_history、payload/隐私页/API/导出包
   consent段同口径、落盘0600旧档兼容坏历史具名
   privacy_corrupt、本地删除清账计consent_history_removed，
   consent_history_is_production恒False），
   生产同意/导出/删除/正式鉴权仍未接。
   本人会话已补到期可见（2026-12-29补：list_own逐处带
   idle_expires_at/effective_expires_at双闸取早者/
   expiry_gate/seconds_left/1小时临期、own_sessions带
   最早到期与临期计数、无会话具名
   named_empty_no_own_session、设置页/API同口径、令牌
   永不回显、expiry_is_production_auth恒False），
   正式鉴权仍未接。
   两内部群置顶已补上限+置顶序（2026-12-29补：每群至多
   20件、超限具名group_pin_limit_reached不落盘、达上限
   重复置顶unchanged不改置顶人、取消释放名额、最近置顶
   先看pinned_at降序同秒seq降序、payload带pinned_limit/
   pinned_remaining/pinned_at_limit/pin_order、群页置顶区
   显上限序与置顶人、落盘重启0600），实时仍未接。
   安全案件已补内部备注（2026-12-29补：追加式交接备注
   作者闭集掌舵人/DeepRhys/六弟、每案至多50条/条500字、
   待复核与已复核可记、空文超长闭集外未知已撤回达上限
   具名拒绝、落盘0600旧档兼容坏备注具名corrupt、撤回
   清备注正文只留哈希墓碑、安全页备注列汇总表单、
   payload notes_summary、CSV只记notes_total、审计只记
   计数、notes_are_enforcement恒False），处置/申诉裁决/
   正式鉴权仍未接。
   安全申诉待裁已补分诊序（2026-12-29补：优先级降序
   同级最旧先、逐件appeal_age_seconds与fresh/stale/
   age_unknown、appeal_triage汇总urgent/陈旧/最老年龄
   空集具名、安全页申诉表优先级年龄列、payload
   appeal_triage/appeal_order、triage_is_decision恒
   False），申诉裁决/处置/正式鉴权仍未接。
   安全申诉已补负责人指派（2026-12-29补：闭集三人只认
   appeal_pending、unassigned取消、同人unchanged、非待裁/
   未知/已撤回/闭集外具名、落盘0600加载成对校验、撤回
   申诉清指派、appeal_triage带by_appeal_reviewer与urgent
   无主计数、安全页负责人列表单、审计不记标题、
   appeal_reviewer_is_decision恒False），申诉裁决/处置/
   正式鉴权仍未接。
   安全申诉已补待裁期限（2026-12-29补：只认
   appeal_pending设/改/清appeal_due_date、坏日期/非待裁/
   未知/已撤回具名、同值unchanged、落盘0600加载成对
   校验、撤回申诉清期限、appeal_due_view五态具名不编数、
   appeal_triage带appeal_due_summary与urgent逾期/无期限
   计数、安全页期限列表单、审计不记标题、
   appeal_due_is_decision恒False），申诉裁决/处置/正式
   鉴权仍未接。
   安全申诉待裁已补 CSV 导出（2026-12-29补：GET
   /cockpit/safety/appeal-export.csv 管理员专属未登录401、
   照 appeal_cases 分诊序导出全部待裁行含 priority/
   appeal_ground/年龄/负责人/期限/due_state、备注只记
   notes_total 正文永不入、公式注入前缀、安全页导出链接、
   payload appeal_export_path/appeal_export_is_decision
   恒False、审计只记 appeal_total 不记标题、撤回后不入
   导出），申诉裁决/处置/正式鉴权仍未接。
   安全申诉已补批量指派负责人（2026-12-29补：POST
   /cockpit/safety/cases/appeal-reviewer-bulk 管理员专属、
   至多50件全有全无、空/重复/超上限/闭集外具名、任一件
   未知/已撤回/非待裁整批具名
   safety_appeal_bulk_invalid_cases applied_total=0不半批
   生效、同人unchanged、写失败整批回滚落盘0600、安全页
   批量表单、payload appeal_bulk_reviewer_max/
   all_or_nothing/appeal_bulk_is_decision恒False、审计
   只记负责人与changed/unchanged计数不记标题），申诉
   裁决/处置/正式鉴权仍未接。
   两内部群消息已补 CSV 导出（2026-12-29补：GET
   /cockpit/groups/export.csv 管理员专属未登录401、group
   闭集 daily/dev、q 与搜索同口径撤回永不命中、坏群/坏
   查询具名400、无 q 导全部行撤回只显 state 正文恒空、
   幂等键/正文哈希永不入、公式注入前缀、群页链接保 q、
   payload export_path/export_is_realtime恒False、审计
   只记 exported_total 不记正文），实时仍未接。
   ERP工单已补批量取消（2026-12-29补：POST
   /cockpit/erp/cancel-bulk 管理员专属未登录401、至多50件
   全有全无、原因闭集、任一件未知/坏状态/有批外已确认
   下游整批具名erp_bulk_invalid_tickets applied_total=0
   不半批生效、已取消计unchanged不覆写原原因、同批下游
   随批取消、空/重复/超上限/闭集外具名、一次落盘写失败
   整批回滚、ERP页批量表单、payload bulk_cancel_max/
   all_or_nothing/reasons、审计只记原因与计数不记标题、
   bulk_is_execution恒False），执行/提醒/实时仍未接。
   核实观测已补来源隔离（2026-12-29补：POST
   /cockpit/skeleton/observation-source-quarantine 管理员
   专属、按source_name+kind隔离/解除上限100须具名原因
   重复unchanged、隔离来源新入账具名
   observation_source_quarantined不落账、幂等重发与其它
   种类不受影响、旧行不删槽位标source_quarantined撤回
   才移除、history带隔离名单与来源汇总quarantined标记
   非管理员具名空、落盘v2 0600 v1旧档兼容坏隔离行具名
   corrupt、审计只记kind:action:结果），生产数据源
   仍未接。
   核实观测隔离已补到期/续期（2026-12-29补：新隔离
   1/7/30天闭集期限默认7天闭集外具名、到期自动放行
   过期行具名expired留名单不再挡、显式期限再隔离续期
   保quarantined_at记renewed_at、无显式期限重复unchanged、
   旧无期限具名legacy_no_expiry仍挡fail-closed可续期转
   有期限、history/status带已到期/旧无期限/1天内到期/
   最早到期、页期限下拉名单state/expires_at/seconds_left、
   落盘v2 0600旧档兼容坏期限具名corrupt），生产数据源
   仍未接。
   账号待处理已补逐行年龄/到期可见（2026-12-29补：注册/
   找回/邮箱验证管理员行逐件 age_seconds/expires_at/
   seconds_left/expiring_within_24h/waiting_state，未验证照
   created+TTL、已验证具名 named_no_ttl_prune_for_verified
   到期 None 不编数、找回照自身 expires_at、坏 created_at
   具名 age_unknown，公开 payload pending 恒空不枚举，
   三页 age/expiry 列/API 同口径），正式鉴权/邮件投递/
   放行仍未接。
   对话待处理已补本人编辑（2026-12-29补：只认本人pending
   原地换文保排位/幂等身份、旧原文不保留、edit_count上限
   100、同文unchanged、已领取具名dialogue_edit_not_pending、
   他人dialogue_not_found不泄存在、落盘edited_at/edit_count
   0600旧档兼容、底部输入页逐件表单/API editable、审计
   不记原文），引擎仍未接线。
   对话待处理已补本人置顶（2026-12-29补：每主人至多
   置顶一件pending、置顶另一件移位、重复/取消unchanged、
   只排本人队列最前跨主人公平轮转不变、领取消费置顶
   取消/过期/失败清置顶、已领取具名
   dialogue_boost_not_pending、他人dialogue_not_found
   不泄存在、list_own boosted/boosted_own_total、status
   boosted_pending_total/boost_scope=owner_queue_only、
   底部输入页逐件表单/API同口径、审计不记原文、落盘
   boosted_at 0600旧档兼容），引擎仍未接线。
   对话已完成已补本人答案导出（2026-12-29补：GET
   /cockpit/skeleton/input-completed-export.csv 会话本人
   专属未登录401、只导本人已完成行含答案与过期时刻、
   待处理原文/他人答案/终态墓碑永不入、公式注入前缀、
   底部输入页导出链接、payload completed_export_path/
   scope=own_completed_only/completed_export_is_engine
   恒False、审计只记completed_total不记答案、确认清
   答案后导出为空），引擎仍未接线。
   发布清单已补闭合+外部依赖具名（2026-12-29补：本目录
   *.py 与64件清单恰好相等无重复、漏列/列了不在盘逐件具名、
   manifest_complete 须闭合才True；app.py 目录外依赖
   overview.py 不在清单具名 location/bytes/sha256、
   bundle_standalone_ready=False、卡点
   external_dependency_not_in_manifest:overview.py、发布页/API
   同口径），清单闭合不等于发布包可独立部署/已部署，入包或
   去依赖留部署放行裁，生产六闸仍0/6。
   外部依赖已补五件入包（2026-12-29补：overview 后链
   tiers/membership_switch/switch_wiring/admin_skeleton
   五件原文合并入 member_overview.py 入清单65件闭合，
   app.py 不再 sys.path 目录外 import，闭合核验照实扫描
   sys.path 入口现 external_dependencies=[]、
   bundle_standalone_ready=True，隔离只拷65件实测可起，
   VENDORED_SOURCES 出处哈希+vendored_drift 具名防双
   正本漂移，发布页/API 同口径），包可独立起不等于已
   部署/上线，生产六闸仍0/6。
   发布包已补 import 闭合（2026-12-29补：AST 核全部 import
   含字面量动态 import，只许本目录模块或标准库，第三方具名
   external_imports、非字面量动态具名
   dynamic_import_unresolved、坏语法具名 parse_errors，任一
   在场 bundle_standalone_ready=False；现第三方无、闭合，
   发布页/API 同口径），import 闭合不等于已部署/上线，
   生产六闸仍0/6。
   发布包已补环境变量配置面清单（2026-12-29补：AST 扫描运行时
   模块环境读法，verify.py 测试件具名排除，只记名字/分类/出处
   值永不入清单；现闭合40个密钥3只记名字/路径16/数值13/设置8，
   动态不可追具名 dynamic_env_unresolved 且 closed=False，
   发布页/API 同口径 env_inventory），清单齐不等于已配置/已部署，
   生产六闸仍0/6。
   持久路径已补备份范围闭合（2026-12-29补：路径变量16路对账
   备份源15路，MEMBER_ADMIN_ACCESS_LOG_PATH JSONL追加访问日志
   非JSON状态具名排除+理由+恢复不重建+日志损失具名，
   scope_closure未交代具名unaccounted且closed=False、排除入备
   冲突具名，发布页/API backup_scope_closure同口径现
   16=入备15+排除1+未交代0），排除不等于已备份、闭合不等于
   备份四证已过/已部署，生产六闸仍0/6。
   发布包已补运行时要求闭合（2026-12-29补：AST扫版本门特性
   算 min_python=3.10，zoneinfo since3.9/sys.stdlib_module_names
   since3.10逐件具名出处，当前解释器meets、8具名时区探针
   tz_missing=[]、tzdata不在65件清单内具名系统tzdata或
   tzdata包、旧解释器具名python_below_min:3.10、缺时区逐件
   具名、runtime_satisfied按实算，发布页/API同口径），
   要求齐不等于已部署/上线，生产六闸仍0/6。
   发布包已补出口网络清单闭合（2026-12-29补：AST扫运行时模块
   出口调用/网络import/硬编码外部URL/动态getattr出口名，
   verify.py测试件具名排除；现仅两处具名——prod_readback.py
   urlopen三闸默认关零请求地址只从环境读不硬编码、
   release_smoke.py HTTPConnection只连回环字面量显式演练才跑，
   未交代出口/动态出口/硬编码外部地址逐件具名closed=False、
   default_egress=zero_by_default，发布页/API同口径
   egress_inventory），清单齐不等于已部署/上线，生产六闸仍0/6。
   发布包已补成员与正本清单双向闭合（2026-12-29补：正本清单\n   release_bundle EXPECTED_ARTIFACTS 65 py+EXPECTED_DOCS 4 md=69，\n   app RELEASE_ARTIFACTS同源引用不双正本；collect未列具名\n   bundle_unlisted_file不静默入包、清单缺失具名\n   bundle_expected_missing不静默少包、秘密先具名，verify_bundle\n   照正本核成员集自洽小包具名bundle_expected_closure_mismatch，\n   bundle_closure/status/发布页/API同口径现69=69闭合），闭合不等于\n   已部署/上线，生产六闸仍0/6。\n   发布包校验已补有界+manifest硬闸全核（2026-12-29补：包16MiB/\n   成员256/单成员4MiB/解压总量16MiB超限具名防解压炸弹，\n   manifest format/entry_total/六闸/deployed/online/sellable/\n   charging/purchasable/price/true_numbers全核篡改具名\n   bundle_gate_claim_invalid包不许自称已部署已上线可售，条目恰\n   三键真整数sha六十四位小写十六进制按名排序变形具名，\n   verify_limits status/verify/发布页/API同口径），有界校验\n   不等于已部署/上线，生产六闸仍0/6。\n   发布包已补秘密内容扫描（2026-12-29补：只拦秘密文件名挡不住
   硬编码值入包，八类模式私钥/AWS/GitHub/api_key_sk/Slack/
   Google/JWT/硬编码口令赋值，collect入包前与verify验包含
   manifest原文双扫，命中具名bundle_secret_content只记文件+
   种类值永不回显，status/verify/发布页/API secret_scan
   69件clean、values_included=False、scan_is_no_secret_
   guarantee=False；首扫抓到verify.py三处BYO假钥匙字面量改
   运行时拼接），扫描干净不等于无秘密保证/已部署，生产六闸
   仍0/6。
   对话答案已补待确认徽标（2026-12-29补：已完成答案此前
   只在底部输入页可见别面看不见、未确认7天过期静默丢；
   dialogue_answer_badge 只计会话本人待确认+24小时内过期+
   本人待处理，答案正文永不入、他人不计、无会话具名
   named_empty_no_session/坏主人具名不显数，左栏浏览徽标
   接本人真数、左栏页/驾驶舱首页/API 同口径显件数+确认
   链接，确认后清），引擎仍未接线。
   本人会员期限已补可见（2026-12-29补：期限/违规此前只在
   管理员面，用户会员页看不见自己开没开/何时到期/剩几天/
   自动续费；own_membership_term_view 只认会话本人、请求
   自报身份忽略、无会话 named_empty_no_session/未知
   named_empty_unknown_user 不回退管理员不编数，带 tier/
   opened/expires_at/state/days_remaining/violations、
   邮箱/user_id 永不入，auto_renew 恒 False、临期/过期
   renewal_needed、renewal_available 恒 False 卡点
   charging_not_open_first_charge_reserved、
   production_term_connected 恒 False，会员页/API
   own_term 同口径），生产期限/续费/收费仍未接。
   本人存储配额状态已补可见（2026-12-29补：个人中心此前只显
   已用/配额原始字节，看不出百分比/剩余/临满；own_storage_view
   只认会话本人、无会话 named_empty_no_session/未知
   named_empty_unknown_user 不回退管理员不编数，百分比/剩余/
   状态照 storage_utilization 同口径80% near_quota/100%
   at_quota/超 over_quota/无限 unlimited具名、邮箱/user_id
   永不入，upgrade_needed临满起、upgrade_available恒False
   卡点 charging_not_open_first_charge_reserved、
   production_storage_connected恒False，设置页/API
   own_storage同口径），生产存储/升级/收费仍未接。
   本人数据源/设备/群配额用量已补可见（2026-12-29补：个人中心
   此前只显存储配额，另三项已用/剩余/临满/未含看不见撞限才
   被拒；own_quota_view 只认会话本人、无会话
   named_empty_no_session/未知 named_empty_unknown_user
   不回退管理员不编数，sources/devices/groups 逐项 used/quota/
   remaining/percent/state 照存储同口径80% near_quota/100%
   at_quota/超 over_quota/配额0 not_included/无限 unlimited/
   坏值具名、汇总计数、邮箱/user_id 永不入，upgrade_needed
   临满起、upgrade_available恒False卡点
   charging_not_open_first_charge_reserved、
   production_quota_connected恒False，设置页/API
   own_quota同口径），生产配额/升级/收费仍未接。
   本人数据类型选择已补可见（2026-12-29补：数据类型页此前
   只有管理员汇总，本人看不见已选几类/配额剩余/降档超配额；
   own_data_selection_view 只认会话本人、无会话
   named_empty_no_session/未知 named_empty_unknown_user
   不回退管理员不编数，已存胜样本、降档超配额
   saved_selection_over_quota_named 具名不截断，带 quota/
   selected_total/remaining/over_by/state、邮箱/user_id
   永不入，upgrade_available 恒 False 卡点
   charging_not_open_first_charge_reserved、supply_ready/
   production_supply_connected 恒 False，数据类型页/API
   own_selection 同口径），生产供给/升级/收费仍未接。
   本人权益开关已补可见（2026-12-29补：权益此前只在管理员
   详情，用户看不出自己开哪些；样本行不含基础四项免费显空、
   中级以上行列 matrix_social 与 OFF_RESERVED 冲突；
   own_entitlements_view 只认会话本人、无会话
   named_empty_no_session/未知 named_empty_unknown_user
   不回退管理员不编数，10项四态 basic_free4/
   granted_in_sample_row/not_granted/
   off_reserved_incl_admin2 计数闭合，matrix_social 与
   call 预留恒关含管理员 listed_in_row 照实不冒充，
   邮箱/user_id 永不入，upgrade_available 恒 False 卡点
   charging_not_open_first_charge_reserved、
   judge_in_membership/bus_only_verifies 明标、
   production_membership_connected 恒 False，会员页/API
   own_entitlements 同口径），生产会员判定/升级/收费仍未接。
   本人账号状态阶梯已补可见（2026-12-29补：个人中心此前
   只显 status 原始值，看不出五级阶梯位置/下一级/违规
   一致性/申诉口径；own_account_standing_view 只认会话
   本人、无会话 named_empty_no_session/未知
   named_empty_unknown_user 不回退管理员不编数，阶梯照
   member_overview LADDER 正本 clean/warned/restricted/
   suspended/banned，带 rung_position/
   expected_status_from_violations/
   status_violations_consistent（不一致具名不静默改写）/
   next_status/violations_to_next，坏值具名、邮箱/user_id
   永不入，appeal_needed 非 clean 起、appeal_live 恒 False
   卡点 appeal_designed_not_live、enforcement_live/
   standing_is_enforcement/production_standing_connected
   恒 False，设置页/API own_standing 同口径），处置/申诉
   裁决/正式鉴权仍未接。
   对话答案已补本人反馈（2026-12-29补：确认清答案时质量
   信号全丢坏答案无痕；rate_completed 只认本人 completed、
   评级闭集 helpful/not_helpful、闭集外具名、他人
   dialogue_not_found 不泄存在、非 completed 具名
   dialogue_answer_not_rateable、同评 unchanged 改评带
   previous_rating，落盘0600空评级不落盘保旧档形状，
   确认/过期/驳回墓碑只留评级不留答案正文，status 带
   helpful/not_helpful/rated/unrated 计数具名空，
   底部输入页逐件有用/没用表单+端点审计只记评级），
   引擎仍未接线。
   对话已完成已补本人追问链（2026-12-29补：已完成答案只能
   确认清掉或等过期、追问新开无链丢上下文；follow_up_completed
   只认本人 completed、他人 dialogue_not_found 不泄存在、
   非 completed 具名 dialogue_followup_not_completed，子件
   新 pending 继承 intent/target/role/tier、只链
   parent_dialogue_id 不复制父答案正文、父保 completed，
   followup_depth 上限20超限具名、配额同 enqueue、幂等
   按主人隔离 duplicate/冲突具名，落盘0600根行不落链字段
   保旧档形状坏链具名 corrupt，list_own/claim/status 带
   parent/depth/followup 计数具名空、底部输入页逐件追问
   表单+端点审计不记正文），引擎仍未接线。
   两内部群本人草稿已补到期（2026-12-29补：未发送草稿此前
   无期限旧草稿永久复活；GROUP_DRAFT_TTL_SECONDS=7天，
   draft_own 带 age_seconds/expires_at/seconds_left/
   ttl_seconds/expiring_within_24h、空具名
   named_empty_no_group_draft 字段 None 不编数，到期具名
   expired_group_draft_pruned 清正文落盘0600不回显、剪枝
   写失败具名 expired_group_draft_prune_write_failed 仍藏
   正文，同文未过期 unchanged 不续期、同文已过期新保存
   刷新，群页/API draft_ttl_seconds/
   draft_expiry_is_realtime=False 同口径），实时仍未接。
   两内部群消息已补编辑窗口（2026-12-29补：本人消息此前
   无时限可改旧结论静默改写；GROUP_EDIT_WINDOW_SECONDS=
   900照 created_at，窗口内带 edit_deadline_at/
   edit_seconds_left、过期具名
   group_message_edit_window_expired 带年龄不改写、
   created_at 缺失/未来具名
   group_message_edit_window_unknown fail-closed、同文
   unchanged 不挡，群页窗口内编辑表单+剩余秒、过期显
   不可改写只留撤回，payload/API edit_window_seconds/
   edit_window_is_realtime=False 同口径），实时仍未接。
   空闲自动锁屏已补（2026-12-29补：opt-in闭集0/300/900/1800默认关、闭集外具名、到期只锁屏不注销auto_lock_is_logout恒False、无基线具名先立基线、活动刷新、手动/解锁原因与基线、/cockpit先判、偏好落盘白名单闭集基线原因不落盘、外观页/API同口径），正式鉴权仍未接。
   ERP工单已补关注者（2026-12-29补：此前只有负责人一人、
   相关人无处登记靠口头盯；关注者闭集三人每单至多2人、
   负责人具名 erp_assignee_already_responsible 不重复、
   闭集外/重复/超上限/已取消具名拒绝、同集 unchanged、
   坏值具名计数、无关注者具名空、watchers_are_reminder
   恒 False；指派移出新负责人、克隆带关注者剔负责人、
   筛选 watcher/unwatched、计数/历史/CSV、ERP页/API
   同口径），提醒/执行/实时仍未接。
   ERP工单已补暂缓到期（2026-12-29补：等外部/等掌舵人此前
   只能口头放着、逾期照催确认照点、到期无人具名；唤醒日+
   原因闭集四项、未来1..90天外具名拒绝、同日同因
   unchanged、空/none 清、到期 snooze_expired 待唤醒不
   自动改状态、暂缓中单件/批量确认具名 erp_ticket_snoozed
   拦截、克隆清暂缓、筛选 snooze 三态/计数/历史/CSV、
   ERP页/API 同口径），提醒/执行/实时仍未接。
   阿拉丁新源已补桥接处置（2026-12-29补：处置闭集
   bridged/internal_only/hold、桥行照分类映射10类→10行错配
   具名、保留类误桥具名、gap行不可桥、保留须具名原因+释放
   条件、同处置unchanged改处置留previous、落盘0600、
   bridge_summary四态闭合、页处置列+表单、端点管理员专属
   审计不记源名），入账/计数/采集/供给仍未接。
   线图自添加源已补按主人隔离（2026-12-29补：此前全局一份
   全量回显串到他人；owner_hash 登记不回显、只列本人、旧
   无主只管理员具名 legacy_unowned_admin_only、同名按主人
   判重、每主人上限20具名、URL 禁带凭证具名、本人删除
   他人不泄存在、隐私导出/删除连带本人源，页/API 同口径），
   用户源仍未接通 connected 恒 False。
   万物接口端点已补撤销/降权（2026-12-29补：登记不可逆
   范围此前无撤销无降权、设备丢了预览仍放行；revoke_thing
   原因闭集四项、闭集外/未知具名、已撤销 unchanged 墓碑
   保留，set_thing_scope 只降不升、升权具名
   thing_scope_upgrade_forbidden、已撤销 thing_revoked，
   预览已撤销具名拒绝不执行，同名重登复活待核验计
   reactivations，payload 计数/页逐件表单/API 同口径），
   端点仍未接通 connected 恒 False。

   开发者市场草稿已补双审登记（2026-12-29补：此前单一
   pending_review、能力+合规两闸无处分开登记；两闸分开判
   pending/pass/fail、不过照闸具名原因、跨闸/未知具名拒绝、
   同判 unchanged 改判带 previous、state 照两闸派生双过
   review_passed_market_closed、旧行坏值具名不编通过、视图
   恒未上架不可售 price=None、页逐件表单/API 计数同口径），
   市场仍未开、买卖提现关死。

   媒体自添加源已补按主人隔离（2026-12-29补：此前全局一份
   全量回显、无本人删除、URL 可带凭证落盘；登记带
   owner_hash 只列本人、旧无主行管理员具名、同名按主人
   判重、上限20件具名、URL 禁 userinfo/敏感查询/片段、
   本人删除他人不泄、页/API 只显本人、隐私导出/删除连带），
   用户源仍未接通 connected 恒 False。
   开发者市场被拒草稿已补整改重提（2026-12-29补：被拒后
   同名被 duplicate 永久占位、只能撤回丢双审历史；
   resubmit_market_listing 只认 review_rejected、未被拒/
   未知具名，被拒闸重置 pending 已过闸保留不重审，旧拒因
   previous_failures 留痕有界20件、resubmit_count 照实增，
   可改类目/接口地址照提交同口径校验，落盘草稿店
   update_record 0600，页被拒行重提表单/API
   resubmitted_total 同口径），市场仍未开、买卖提现关死。
   军师简报已补多源三角对账（2026-12-29补：简报此前只
   登记一个输入源、单源预览不具名源不足；set_junshi_evidence
   闭集六输入增删、≥3源 triangulation_ready、不足具名带
   缺数、坏源具名、删最后一源具名拒绝、unchanged、落盘
   0600，预览卡点具名、payload evidence_summary 三态闭合、
   页证据列+逐件表单、端点管理员专属审计不记标题），
   源齐不等于判定/执行/上线，verdict 恒待补。
   总线路由已补 D1 写入预算（2026-12-29补：路由此前无
   写入估算、未预算静默堆积；set_bus_route_d1_budget
   模式闭集批量结算/只读零写、per_event 具名禁止、坏值
   具名拒绝、同值 unchanged、落盘0600，三态
   unbudgeted/budgeted/invalid 计数闭合、估算对70k预警/
   90k熔断/10万上限与余量、预览卡点具名、页逐件表单/
   API 同口径、端点管理员专属审计不记名），估算不等于
   生产计量，路由仍未注册未部署、总线永不暴露。

   数据炼金已补阶梯前置（2026-12-29补：高层草稿此前可跳层
   登记、预览只看档位深度；alchemy_draft_view 逐件派生
   prerequisite/missing/ladder_state，每层须同数据类型低层
   草稿齐备、缺层具名 ladder_prerequisites_missing_named、
   坏层级/gap行 ladder_invalid_named、视图恒不可售，
   预览缺层卡点具名入 blockers、ladder_summary 三态闭合、
   页/API 同口径），供给/开卖仍未接，transactions=0。

   大脑对齐草稿已补核实登记（2026-12-29补：草稿此前只有
   pending_alignment、核实无处落、提交回包误带炼金
   ladder 字段；brain_draft_view 三态 unverified_named /
   verified_pending_alignment / verification_invalid_named，
   written/readback/deployed 恒 False 篡改不能自称入脑，
   set_brain_draft_verification 判定+证据种类双闭集、缺
   证据具名拒绝、同判 unchanged、落盘0600，预览未核实
   卡点具名、verification_summary 三态闭合、页逐件表单/
   API 同口径、端点管理员专属审计不记标题），核实不等于
   写入/回读/对齐，embedding 阻断脑写仍未接、书办290/0。

   意义引擎查询已补多语言多法登记（2026-12-29补：判重
   此前只认文本、同查询换语言换方法误拒与全语言并行
   图纸冲突；判重改三元组、查询视图 query_state 三态
   坏行具名降级方法具名、query_summary 计数闭合
   summary_is_retrieval=False，预览同文多行具名歧义
   带候选、精确选一件、路由降级具名入卡点，草稿身份
   只对 meaning_queries 以 text 为身份统一撤回/改名
   可达 occurrence 消歧，页/API 同口径、审计不记查询文），
   链仍未交付 delivered=0、语义真数0/68。

   三能力已补主归属逐引擎映射闭合（2026-12-29补：映射此前
   只有5/3/4计数、逐引擎未具名；ENGINE_ABILITY_MAP照12
   映射正本登记主归属+次职，engine_ability_mapping_view
   派生12恰一主归属/5-3-4闭合/次职不重复计/其余14不
   映射，漏映射/双主归属/未知/坏能力/次职含主逐件具名
   mapping_invalid_named，payload/预览/引擎页映射表同
   口径），映射齐不等于已应用/试行已跑/定版，run_ready
   恒False、真数0/118未翻。

   协同办公已补预留面/分级运输派生（2026-12-29补：通讯面
   通话 OFF_RESERVED 此前可登记秒级计划冒充
   pending_event_wiring、预览不具名；office_plan_view
   逐件派生 off_reserved_call_named/坏行
   office_plan_invalid_named、三档运输状态秒级未证/
   分钟级轮询不冒充真实时/批处理轮询相容，
   claim_realtime 恒 False，预览预留与分级卡点具名、
   plan_summary 计数闭合 summary_is_realtime=False、
   页/API 同口径），通话开通/事件层接线/真实时仍未接、
   真数0/118未翻。

   许可计划已补区域前置派生（2026-12-29补：licence13
   此前原样回显看似一揽子待签、点火/首抓冒充
   pending_signoff；licence_plan_view 逐件派生四区前置
   A7已生效 openalex/B/C/D hold 具名/三锁0/19/点火
   首抓 reserved_named，种类区域不配具名
   licence_kind_area_mismatch、坏行
   licence_plan_invalid_named 篡改不能自称签核，预览
   区域卡点具名、plan_summary 计数闭合
   summary_is_signoff=False、页/API 同口径），签核/
   点火/首抓/开卖仍未接、三锁0/19、真数0/118未翻。

   网盘云端计划已补区域前置派生（2026-12-29补：计划此前
   原样回显、种类区域不配不具名、聊天投递未证冒充
   pending_sync_verify；cloud_plan_view 逐件派生四区前置
   快照2026-12-28亲验陈旧复查/wiki每时覆盖不冒充真实时/
   chat_delivery_unproven_named，种类区域不配具名
   cloud_kind_area_mismatch、坏行
   cloud_plan_invalid_named 篡改不能自称上线，预览区域
   卡点具名、plan_summary 计数闭合
   summary_is_online=False、页/API 同口径），同步/上线/
   现况复查仍未接、聊天投递仍未亲测、真数0/118未翻。

   运行矩阵线已补实物证据+等牌登记（2026-12-29补：线此前
   artifact 恒 None、无等牌双账分不出待补/卡点、且可派活给
   掌舵人席；工作席只 deeprhys/liudi 非工作席具名
   runtime_seat_not_work_seat，runtime_line_view 三态派生
   证据待主席验收/挂等牌/无实物具名待补、坏行
   runtime_line_invalid_named 篡改不能自称验收，
   set_runtime_line_evidence 二选一互斥 unchanged 落盘0600，
   预览卡点具名、line_summary 计数闭合
   summary_is_acceptance=False、页逐件表单/API 同口径、端点
   管理员专属审计不记标题路径），派单/执行/验收/实时调度
   仍未接、真数0/118未翻。

   备份任务已补四证映射+保留域派生（2026-12-29补：任务此前
   种类×目标任意配、解密/只留2份同 pending_proof 冒充团队
   可执行；BACKUP_KIND_PROOFS 照四证映射 decrypt/keep2
   reserved_named 保留掌舵人、warehouse 非四证不凑数，
   种类目标不配具名 backup_kind_target_mismatch、坏行
   backup_task_invalid_named 篡改不能自称已执行/四证已过，
   预览保留卡点具名、task_summary 计数闭合
   summary_is_proof=False、页/API 同口径），同步/解密/删除/
   恢复仍未接、四证0/4、真数0/118未翻。

   图纸导航已补跨表对账（2026-12-29补：面表此前只自证
   分类/系统计数闭合、挂载数据口/大类/预留表漂移静默；
   blueprint_navigation_reconciliation_view 逐面核
   id/label/path/system/class 与挂载一致、路径与数据口
   唯一、预留恰 teaching/matrix/call 灰显不可激活、
   ready_sample31/ready_production0，漂移具名
   navigation_drift_named 带 problems，payload/预览/页/
   驾驶舱摘要同口径 reconciliation_is_deployment=false），
   部署/上线仍未接、真数0/118未翻。

   两内部群已补本人免打扰（2026-12-29补：徽标此前普通未读
   与@提及同显无免打扰；落盘v5 muted本人×群旧v1–v4兼容
   坏行具名0600回滚，只压左栏徽标普通未读未读照计@提及
   仍显badge_total/muted_suppressed_total，群页表单/端点
   管理员专属审计只记动作，隐私导出删除含免打扰），通知/
   实时仍未接、真数0/118未翻。

   万物接口端点已补待核验到期（2026-12-29补：登记此前
   无限期 pending_verify、旧手脚预览照旧放行；30天核验
   窗临期7天 verify_expiring_soon、过期
   verify_expired_named/坏窗 verify_window_invalid_named
   预览具名拦截，旧行无时刻不编新鲜、篡改不能自称已
   接通，续核验只在临期/过期/坏窗开新窗太早 unchanged
   落盘0600，页核验窗列+表单/API计数同口径、端点管理
   员专属审计只记结果），接通/执行仍未接、真数0/118未翻。

   外观已补本人预设（2026-12-29补：外观此前只有一份当前
   值、调好搭配换一套全丢；预设只视觉五项锁屏/提醒/
   自动锁不进应用不改，本人隔离至多10件名1–24字，
   同值 unchanged、满额/坏名/未知/篡改具名
   preset_invalid_named，落盘偏好店 appearance_presets
   主人哈希白名单0600写失败回滚，页表+表单/API同口径、
   端点管理员专属审计不记名，隐私导出/删除含本人预设），
   皮肤资产接线/部署仍未接、真数0/118未翻。

   本人通知偏好已补（2026-12-29补：六类通知此前无偏好面、
   通知一接只能全开吵人或全关漏事；类别闭集六项+免打扰
   时段本人自设 HH:MM 校验起止相同具名，闭集外/坏布尔/
   坏时段具名拒绝、同值 unchanged、落盘 user_settings
   主人哈希白名单0600写失败回滚，篡改行
   notifications_invalid_named 不编计数，channel 恒
   in_app_only、email/push/delivery 恒未接
   preference_is_delivery=False，设置页表单/API同口径、
   端点管理员专属审计只记计数，隐私导出/删除含本人
   偏好），通知投递仍未接、真数0/118未翻。

   本人常用面收藏已补（2026-12-29补：左栏34面此前无本人
   钉面、常用面每次翻六大类；本人隔离至多8件照钉序，
   预留面具名 face_reserved_not_pinnable_named 不可钉、
   未知/坏动作/满额具名拒绝、同态 unchanged，落盘
   user_settings 主人哈希白名单0600写失败回滚，篡改行
   pinned_faces_invalid_named 不编计数，pin_is_activation
   恒False、reserved_pinnable恒False，左栏页表单/端点
   管理员专属审计只记动作、settings/left-rail API同
   口径，隐私导出/删除含本人钉面），开通/激活/部署
   仍未接、预留3面仍OFF_RESERVED、真数0/118未翻。

   左栏34面已补搜索（2026-12-29补：找面此前只能翻六大类、
   预留/内部面混排看不出状态；search_blueprint_faces
   关键词+大类/类/系统三闭集筛选，坏筛选/超长/非文本
   具名拒绝 matched_total=None 不静默全量，空结果
   named_empty_no_face_match，逐件 state 预留
   reserved_grey_named/管理员面/用户面、pinned_own 照
   本人钉面派生坏行 None，三路计数闭合 matched_total，
   search_is_activation/reserved_openable 恒 False，
   左栏页搜索表单+结果列预留面不给链接/API face_search
   同口径、坏筛选400具名），开通/激活/部署仍未接、
   预留3面仍OFF_RESERVED、真数0/118未翻。

   本人对话未发送草稿已补（2026-12-29补：底部输入此前
   刷新/切面丢未发送私密原文、群草稿已有对话草稿无；
   本人隔离文本≤2000字+对象+附件7天过期不复活、预留
   对象不可存、空/超长/未知具名拒绝、同文 unchanged
   不滚过期，落盘 user_settings 主人哈希白名单0600
   写失败回滚，过期/篡改具名原文不回显，输入页预填+
   保存/清除表单/API dialogue_draft 同口径、端点管理
   员专属审计不记原文，发送同文自动清、隐私导出只
   元数据删除清本人，sent/queued/draft_is_sent/
   engine_wired 恒 False），发送/排队/引擎接线仍未接、
   真数0/118未翻。

   本人账号安全活动已补（2026-12-29补：设置面此前只显
   活跃会话数、异常登录无处核对；事件闭集七类登录成功/
   失败/锁定/登出/撤销单会话/撤销其它/管理员撤销，只记
   kind/at/count 有界50件，本人隔离落盘主人哈希白名单
   0600写失败回滚，邮箱/IP/密码/令牌永不入账，未知邮箱
   失败不建账防枚举，篡改行
   security_activity_invalid_named 不编计数，设置页
   活动卡/settings API 同口径 by_kind 闭合，隐私导出/
   删除含本人活动，formal_auth_connected/
   activity_is_production_auth 恒 False），正式鉴权
   仍未接、真数0/118未翻。

   ERP工单已补周期规则（2026-12-29补：「周期单」标签此前
   无规则/下次发生日、只能克隆手工重拟；规则闭集
   none/daily/weekly/monthly+间隔1–12+可选截止日锚=
   期限日，无期限具名拒绝，派生下次/错过/upcoming至多
   3次、月末钳位不漂移、截止结束/坏值/缺锚具名，
   unchanged落盘0600、克隆清周期、历史 recurrence_set，
   筛选/计数/汇总/页表单/CSV/端点管理员专属同口径，
   auto_create/reminder 恒未接），自动建单/提醒/执行
   仍未接、真数0/118未翻。

   两内部群已补定时发送登记（2026-12-29补：草稿此前无
   发送时刻、约钟点发只能守时钟；落盘v6 scheduled
   本人×群至多20件未来至多30天，过去/太远/坏值具名
   拒绝、同文同时 unchanged，旧v1–v5兼容坏行具名
   0600回滚，到期只具名 due_named_not_sent 不真发
   sent/auto_send_wired恒False，取消只认本人不泄
   存在，群页表单/端点管理员专属审计不记原文，隐私
   导出只计数删除含定时件），自动发送/实时仍未接、
   真数0/118未翻。

   两内部群已补投票（2026-12-29补：群内此前只能靠消息
   争论、团队偏好无处计票；落盘v7 polls每群至多20件
   问题≤200字选项2–6个不重复，坏值具名拒绝同题进行中
   unchanged，旧v1–v6兼容坏行具名0600回滚，计票逐读
   派生不存计数，投票可改、关闭/删除只认发起人删除只
   删已关闭，平票/零票/胜出 outcome 具名，
   result_is_decision恒False不冒充裁定，群页表单/端点
   管理员专属审计不记问题，隐私导出只计数删除含发起
   件与本人票），实时/裁定/执行仍未接、真数0/118未翻。

   数据类型已补本人关注清单（2026-12-29补：19行此前只有
   深选配额选择、盯 gap 灰行只能占名额或无处记；本人
   隔离至多10件，关注/取消闭集、未知/坏动作/满额具名
   拒绝、同态 unchanged，落盘 user_settings 主人哈希
   白名单0600写失败回滚，逐件 watch_state 分 bridged/
   gap/许可受阻具名+chain_blocked_at、计数闭合，篡改
   data_watchlist_invalid_named 不编数，watch_is_selection/
   consumes_deep_quota/notification_delivery_wired/
   supply_ready 恒 False，payload/页表单/端点管理员专属
   审计只记动作，隐私导出/删除含本人关注），供给/通知
   投递/部署仍未接、gap仍灰三锁0/19、真数0/118未翻。

   数据类型已补对比视图（2026-12-29补：19行此前只能逐行
   看、深选配额有限选哪类无处并排比；data_type_compare_
   view 2–4类派生桥接/卡数/权威源/链卡点/已选人数/本人
   已选关注深度/四档深度，计数闭合、differences六字段
   具名，无请求具名空、件数外/重复/未知/坏id具名拒绝
   compared_total=None，compare_is_recommendation/
   selection/consumes_deep_quota/supply_ready恒False，
   payload/页四下拉表单+对比表/API同口径、坏对比400
   具名、审计只记query键名），推荐/深选/供给/部署仍
   未接、gap仍灰三锁0/19、真数0/118未翻。

   媒体自添加源已补本人编辑（2026-12-29补：登记错名/错类/
   错地址此前只能删除重登、历史全丢；只认本人行他人/未知
   同具名不泄存在，照登记口径校验种类/https/URL不带凭证，
   本人同名具名拒绝、同值 unchanged 不滚计数，改动重置
   pending_verify、connected/key_stored/key_in_bus恒False、
   edits照实增、edit_is_verification恒False，落盘草稿店
   写失败整行回滚，媒体页逐源编辑表单/端点管理员专属
   审计只记结果不记名址），核验/接通/部署仍未接、
   真数0/118未翻。

   本人设备已补登记（2026-12-29补：档位设备配额此前只有
   已用/剩余数字、无本人设备清单，名额被哪台占无处核对；
   本人隔离至多10件，种类闭集七项、名本人唯一，坏动作/
   坏名/闭集外/同名异类具名拒绝、同名同类 unchanged，
   照档位配额闸入门2台达限具名，落盘 user_settings
   主人哈希白名单0600写失败回滚，by_kind 闭合、篡改
   own_devices_invalid_named 不编数，connected/verified/
   remote_control_wired/registration_is_connection 恒
   False、序列号/地址永不登记，设置页卡+登记/撤销表单/
   端点管理员专属审计不记名、settings API 同口径，隐私
   导出紧凑段删除含本人设备），接通/核验/远程控制/部署
   仍未接、真数0/118未翻。

   本人MCP/API访问已补登记（2026-12-29补：会员MCP/API开关
   此前无本人访问清单，范围/到期/撤销无处核对；
   api_access_grants 本人隔离至多10件，范围闭集
   data_read/mcp_read/usage_read、预留 matrix_social/call/
   strategist_api 具名拒绝不开，到期只7/30/90天，坏值/
   同名具名拒绝、同态 unchanged、撤销重登/轮换 rotations
   照实增、轮换改范围具名拒绝，视图派生待签发/临期/过期/
   已撤销具名计数闭合、篡改 api_access_invalid_named 不
   编数，令牌值永不签发/不存/不回显、bus_verification_
   wired/scope_is_permission/registration_is_issuance 恒
   False，落盘主人哈希白名单0600写失败回滚，设置页卡+
   表单/端点管理员专属审计不记标签、settings API 同口径，
   隐私导出紧凑段删除含本人登记），签发/总线核验/开通/
   部署仍未接、预留范围仍关、真数0/118未翻。

   ERP工单已补附件元数据（2026-12-29补：工单此前无附件清单、
   证据/截图/表格只能备注口头提；种类闭集 document/image/
   spreadsheet/archive/other，每单至多10件单件100MiB合计
   200MiB，名≤80字不带路径、可执行扩展名具名拒绝、可选
   sha256，同名同值 unchanged 异值具名、移除未知/已取消
   具名，落盘草稿店0600写失败回滚，视图 attachments_
   registered/named_empty/attachments_invalid_named 篡改
   具名计数闭合，筛选 none/has/invalid、汇总/历史
   attachments_set/克隆清附件/页列表单/CSV四列同口径，
   端点管理员专属审计不记文件名，content_stored/upload_
   wired/download_wired/registration_is_storage/
   registration_is_verification 恒 False），上传/存储/
   下载/核验/部署仍未接、真数0/118未翻。

   三能力已补盲评人提名登记（2026-12-29补：盲评人未命名此前
   无处落、提名/同意/任命混谈；提名至多8件目标4名合格，
   专长/独立性闭集，主席/六弟/掌舵人/Gemini 具名排除，
   冲突已声明不计目标，同名同值 unchanged 异值具名、撤回
   未知具名，视图 insufficient/ready_pending_consent/invalid
   三态计数闭合篡改具名，落盘状态店白名单0600回滚，引擎页
   表+表单/端点管理员专属审计不记名，consent/appointed/
   nomination_is_appointment/blind_reviewers_named/
   budget_presented/run_ready/trial_run 恒 False），同意/
   任命/预算/试行/部署仍未接、真数0/118未翻。

   三能力已补试行预算方案登记（2026-12-29补：预算上限此前
   只有硬编码、方案无处落呈报/批准/花费混谈；单方案登记/
   撤回，上限48轮/384次/576000令牌/2.4小时超上限具名
   trial_budget_over_cap_named，坏值具名、同值 unchanged
   改值 revisions 增，视图 named_empty/proposal_within_cap_
   pending_presentation/invalid 三态余量闭合篡改具名，落盘
   状态店白名单0600回滚，引擎页表单/端点管理员专属审计只
   记动作，budget_presented/approved/proposal_is_
   presentation/run_ready/trial_run 恒 False、spent 恒0），
   呈报/批准/花费/试行/部署仍未接、真数0/118未翻。

   本人时区已补偏好+顶栏本人时钟（2026-12-29补：时区此前
   只有预览参数、页写死上海读数；本人隔离闭集八区照顶栏，
   未设 named_empty 具名空不猜 IP/设备时区，坏区具名
   unknown_timezone、同值 unchanged、清除具名、篡改
   timezone_invalid_named 不编读数，落盘主人哈希白名单
   0600回滚，顶栏/设置页+API 本人 clock_reading 同口径，
   端点管理员专属审计只记状态，导出 timezone_own、删除
   清本人，timezone_guessed/ip_timezone_guessed/
   device_timezone_read/precise_location_requested 恒
   False），定位/部署仍未接、真数0/118未翻。

   本人无障碍已补偏好（2026-12-29补：契约有地标/焦点/减
   动效/高对比/播报、本人设置此前无处落；五项闭集字号
   100/112/125/150、对比度、动效、播报、焦点高亮本人
   隔离，闭集外/坏值具名、同值 unchanged、篡改
   accessibility_invalid_named 不编计数，落盘主人哈希
   白名单0600回滚，设置页卡+表单/端点管理员专属审计只
   记计数、settings API 同口径，导出紧凑段只带非默认
   字段、删除清本人，device_settings_read/os_preference_
   read/skin_applied/preference_is_skin/colour_alone_
   encoding 恒 False），皮肤生效/部署仍未接、真数0/118
   未翻。

   教育计划已补区域前置派生（2026-12-29补：计划此前原样
   回显、种类×区域任意配、教学格冒充 pending_coverage；
   四区照现况派生 P0未采集许可待签商业候选 World Bank+
   UNESCO UIS、UNICEF 只内部、覆盖表未建、国家EMIS为零、
   教学格 OFF_RESERVED 管理员同灰 lit=0，种类不配具名
   education_kind_area_mismatch，坏行具名篡改不编已采集/
   全球已覆盖，汇总计数闭合 summary_is_coverage/collection
   恒 False，预览/payload/页同口径），采集/点亮/开卖/部署
   仍未接、国家卡0、真数0/118未翻。

   矩阵第三方AI已补参与者登记（2026-12-29补：标身份/受限/
   可审计可移除此前只有契约文字、无登记面；至多20件，
   标签/厂商≤40字，圈 vendor/user、知识范围
   none_selected/user_selected_subset/public_only、限制
   answer_only/read_only/no_tools 三闭集，坏值具名、同值
   unchanged、同名异值具名、移除未知具名，视图
   named_empty/registered_off_reserved/invalid 三态计数
   闭合篡改具名不编数，joined_total 恒0、
   registration_is_joining/enabled/key_stored/key_in_bus
   恒 False、Key永不登记，落盘状态店白名单0600回滚，
   矩阵页表+登记/移除表单/端点管理员专属审计不记标签、
   payload 同口径，open/invite/messages 仍403），入群/
   开通/部署仍未接、OFF_RESERVED 管理员同灰、真数0/118
   未翻。

   ERP工单已补模板（2026-12-29补：克隆只能复制现存单、
   常用结构无处存、源单撤回结构全丢；模板至多20件名≤40字
   唯一，字段照工单闭集校验坏值具名，save 照字段或填
   ticket_id 照单结构存源单坏字段具名，同值 unchanged、
   异值更新 revisions 增 uses 保留，delete 未知具名；
   apply 只拟 draft 负责人/标签/子任务照模板清单全未完成
   source_template 留痕，标题必填重名具名，uses 先落盘
   写失败回滚不拟单；视图 named_empty/templates_saved_
   named/invalid 三态计数闭合篡改具名不编数，落盘状态店
   新段 erp_templates 白名单0600回滚、期限/备注/附件/依赖
   不入模板，ERP页表+保存/应用/删除表单/端点管理员专属
   审计不记名、payload 同口径，template_is_execution/
   auto_create/reminder_wired 恒 False），确认/执行/提醒/
   部署仍未接、真数0/118未翻。

   两内部群已补群公告（2026-12-29补：置顶/投票/定时都有、
   常驻公告无处落无到期、过期冒充现行；每群至多一件
   文≤500字、ttl闭集0/1/7/30天，空/超长/坏ttl/未知群/
   非成员具名，同文同ttl unchanged、替换 revisions 增，
   清除只认设置人或掌舵人他人具名、空清 unchanged；
   视图 named_empty/active/expired_named 三态，过期
   具名正文不显，announcement_is_decision/realtime 恒
   False，落盘 v8 旧v1–v7兼容坏件具名0600回滚，群页
   公告行+设置/清除表单/端点管理员专属审计不记正文、
   payload同口径，导出紧凑计数不带正文、删除purge含
   公告），裁定/执行/实时/部署仍未接、真数0/118未翻。

   对话答案已补收藏保留（2026-12-29补：确认即清、未确认
   7天过期清，有用答案无处保留；本人显式收藏至多20件，
   动作闭集 bookmark/unbookmark，他人具名不泄存在、
   坏动作/非已完成具名、同态 unchanged、满额具名，
   收藏行不过TTL、收藏中 ack 具名拦截、取消收藏恢复
   过期，retention_state bookmarked_retained_named/
   expires_named、收藏行不编倒计时，落盘旧行兼容坏行
   具名0600回滚，输入页表单+计数/端点管理员专属审计
   不记答案、payload 同口径，bookmark_is_engine 恒
   False），引擎接线/部署仍未接、真数0/118未翻。

   万物接口已补场景规则登记（2026-12-29补：单件预览外
   多手脚联动无处落、不可逆确认无处具名、端点撤销/过期/
   降权后旧场景冒充可用；场景至多20件名≤40字唯一，触发
   manual/scheduled/event闭集，步骤1–8件绑已登记端点，
   端点未知/已撤销/范围不足登记具名拒绝，坏值具名、同值
   unchanged、同名异值具名、移除未知具名；视图
   ready_pending_connection/blocked派生逐步骤具名
   blockers、不可逆confirmation_required，计数闭合篡改
   具名不编数，executed_total恒0、automation_wired/
   registration_is_execution/connected恒False，落盘状态店
   新段thing_scenes白名单0600回滚、钥匙/端点地址永不入
   场景段，万物页表+登记/移除表单/端点管理员专属审计
   不记名、payload同口径），接通/执行/自动化/部署仍未接、
   真数0/118未翻。

   右栏已补本人逐格自选图（2026-12-29补：六格只有固定
   形状推荐与按线图类一份偏好、逐格自选无处落、档位锁
   无法逐格核对；六格×十二图闭集自选/重置，推荐由形状
   派生，未知格/图/坏动作具名、同态 unchanged，判定照
   会话档位管理员超集 free2/entry3/medium5/advanced6，
   锁格自选具名拒绝不解锁、降档旧选择保留
   tier_locked_grey 不激活可重置清理，计数闭合篡改具名
   不编数，value/source具名空，layout_is_permission/
   design_attached/production_source_connected恒False，
   落盘主人哈希白名单0600回滚、导出只带本人映射删设置
   同清，右栏页逐格表+表单/端点会话判定审计只记动作
   结果、payload own_slots同口径），设计接入/生产源/
   部署仍未接、真数0/118未翻。

   左栏已补本人最近访问面（2026-12-29补：钉面管已知的面、
   搜索管找面、刚去过的面无处回看；访问34面页面自动记
   至多12件去重置顶，只存面id+时刻查询串永不入账，同面
   300秒内重访 unchanged、时钟倒退钳位保序，未知/坏动作
   具名，预留面 reserved_grey_named 照实标灰不激活，
   视图 named_empty/ready/invalid 三态 by_class 计数闭合
   篡改具名不编数，history_is_activation/reserved_
   openable/query_stored 恒 False，落盘主人哈希白名单
   0600回滚、导出包不带历史防超8192字段闸、删本人设置
   同清，左栏页行+清除表单/端点管理员专属审计只记动作
   结果、payload 同口径），权限开通/预留开通/部署仍未接、
   真数0/118未翻。

- 传统方式+AI客服（2026-12-29，safety面内）：文章先解决
  常规、AI只核实状态处理例外；六大类+面板使用+支付两专栏
  按具体面归问题、直达+跨栏目搜索、14件闭合；交接包免重复；
  紧急直达、人工批准、申诉永开；新增待完善闭环审核才发布；
  三入口同一问题区。AI引擎未接线不冒充上线，生产六闸0/6、
  sellable=0、真数0/118未翻。verify 2921/2921。
