# 采集·分类·定时融合方式正式记录（2026-12-28，掌舵人令记录）

## 缘起
掌舵人 2026-12-28 点破：四个系统（大脑/总线/会员/驾驶舱）信息已集中融合，但数据源的集中融合同时处理被忽略。链条定序：先找到同时采集的同步 → 信息分类好 → 每一种信息对接到不同的用户等级会员；并令本方式记录到仓库和 Wiki。

## 现状实数（亲查）
- 数据源散五处：目录卡在主仓、采集在阿拉丁、接入在总线、开关在会员、研判在军师，无一层同时处理。目录卡 214 卡/127 源，bite_ok 162、mismatch 1、duplicate 49；三源三角锁齐 0/17，商用双过 0，sellable=0。
- 同时采集同步层不存在：三个 GitHub Actions 定时器各自串行逐源 curl 阿拉丁 ingest，源间只有 sleep 3 秒，无共同时间窗、无批次键、无跨源对齐点、无偏差清单。
- 三个定时器同仓（gonghailink/Second-Brain 的 .github/workflows/）：aladdin-daily（北京 08:00/20:00，25 源）、aladdin-adsb（每小时 :13）、aladdin-weekly/GBA（周一北京 08:17，五腿）。采集脚本与数据湖在 aladdin-data 私仓，ingest 引擎是独立服务。
- GitHub 官方 schedule 实测延迟 3h40m–5h41m，GBA 首窗 2026-12-28 08:00 未跑（16:00 复查欠账）；本地脚本随机器轮换停。定时最稳：Cloudflare Cron Triggers 挂总线 Worker 为主点火（准时、带批次号进融合层），GitHub 留作后备与重活执行。
- 卡面分类体系不存在：213 张单卡 category 字段 0 次，未分类 213/213。「17 类」是三源锁补正稿类数，不是卡面分类法，两套 17 防混。
- 会员四档开关骨架在（免费头条浅看/入门选一源/中级按类单买/高级全类+API），但十七类信息与四档无逐类映射，开关只认档位不认类别。
- 数据炼金原典：《数据炼金方式（完美版）》id 91b7698e（已并入《阿拉丁主档》fa70e15b）；五律、价值阶梯 L0 燃料→L5 副驾驶、炼金炉三件、双炉互喂。

## 融合方式（定版方向，施工逐件划行）
1. **一个点火器**：三定时器合一为一个统一点火器文件，内部分轮次（每日/每小时/每周），触发带 round_id（按计划节拍时刻生成，迟到标 late 不冒充准时）与时间窗声明；concurrency 按轮次分组防排队，服务端 (round_id, source) 幂等唯一键防双点；每轮收尾产批次账（应到/实到/缺谁/迟到/FAIL）。硬前置：GBA 自动首轮 schedule 证据落账前 weekly 原文件一字不动。
2. **同时采集同步**：同一轮次一起采、同一时间窗对齐（按各国官方发布时刻算轮次与容差）、采完一起验真（三源三角锁）一起入仓；同 round 多源在总线器官按实体/时间/地点对齐去重再分发四系统。
3. **信息分类 17 类**：以欧盟 DCAT-AP 13 主题+美国 data.gov 为发达国家标尺，映射我方 17 类（经济财政/贸易/人口社会/劳动/健康/教育科研/能源/环境/农业食品/地理/企业法人/政府公共/人道灾害/文化图书/生物生态/新闻事件/知识图谱语料）；每卡三轴必填：主题类闭集 × ISO 地理 × 层级（门户/数据集/指标）；机器初分→异席复核错分率→未分类 213→0 才关。
4. **数据源融合器官（挂总线，不另起第五系统）**：一本源账（214 卡为种子，每源一行：官方门/api 门/许可/三锁三格/新鲜度/档位映射/代理标记，账住总线 D1，目录卡降为导入源不双写）、一个判定器（源状态一变即重算四结论：可采否/可供否/可售否/可研判否，同源同刻，锁缺一格全关）、一个供数口（/api/data/sources + /api/data/:source 过会员票，现查/入湖同口标来源路与锁状态；CLI 挂 data 器官，军师 API 不卖）。
5. **会员对接**：17 类逐类 × 四档全表——免费头条浅看（表面层，深表不入湖）、入门自选 1 类深看、中级按类单买+自带源、高级全类单买+API；军事开支 SIPRI 许可停门外各档不可供；供数还须过判定器，开关开但锁/许可没过不供。
6. **数据炼金贯穿**：一份燃料五级变现不重复采集；PIT 快照只追加不覆盖（初值+修正+发布/抓取时刻）；先内用见疗效再对外收租；数字带源、判决器闸。

## 施工序（骨架先行）
源账 schema+214 卡导入器 → 判定器四结论纯函数核 → 总线只读供数面 → 点火器合一（GBA 首轮落账后）→ 分类写卡清零 → 会员开关改吃判定结论+类别维度 → 军师引用等级 → 驾驶舱按类渲染 → CLI data 器官。

## 保留域
首装首抓、付费源、每类价格、首收、sellable 翻转归掌舵人；分类定版、许可与口径落字归指挥官（恢复后）。sellable=0、charging=false 不变。

## 分件报告索引（2026-12-28）
- 数据源集中融合设计 S5：mesh/design/data-source-fusion-20261228.md
- 同时采集同步盘点 S5b：mesh/design/collection-sync-mechanism-20261228.md
- 信息分类盘点 S5c：mesh/design/datasource-classification-20261228.md
- 会员对接表 S5d：mesh/design/data-category-tier-map-20261228.md
- 数据炼金映射 S5e：mesh/design/data-alchemy-fusion-20261228.md
- 三定时器合一 S5f：mesh/design/three-timer-merge-20261228.md
- 定时器仓位核查 S5g：wiki timer-merge-repo-check-20261228.md

## 更新（2026-12-28 11:49，掌舵人令完善整理并应用）

### 一主一备一哨（定时定版）
1. **主定时第一**：Cloudflare Cron Triggers 挂总线 gw Worker，唯一总闹钟，分钟级触发秒级抖动，准时点火、带 round_id 进融合层；免费档全账号 5 个 trigger 只占 1 个内部分轮次。落地前须亲核生产触发器真在跑（cron_run_logs），triggers 配置入仓防部署冲掉。
2. **兜底第二**：GitHub 官方 schedule 保留低频每日对账（应到 vs 实到、缺轮补采标 late），不再承担主点火；官方明说高负载可延迟、排队可丢弃无痕，本仓实测延迟 3h40m–5h41m，兜底不求准时求不漏。
3. **哨兵第三**：本地脚本只盯 cron_run_logs 新鲜度敲人，不直接点火，防双主打架（机器轮换即停，2026-12-10 整席停摆 39 分钟实证）。幂等键 (round_id, source) 上生产后三路才敢叠。

### 三合一定时器冲突审计八解法（缺一不切换）
1. cron 时刻重叠（周一 daily 约 70 分钟窗内必落 adsb+weekly）现役已存在非合并产生：三 cron 原样，round_id 按计划节拍、迟到标 late。
2. concurrency 真冲突：全局一组会让每小时 adsb 排队等 daily 约 70 分钟毁节拍 → 按轮次分组 `aladdin-igniter-${round}`。
3. secret 无冲突：仅 GH_PAT、ALADDIN_TOKEN 两件同名同义，零迁移不扩散注入面。
4. push heartbeat 冲突面：路由首判 event_name=push 只放行 heartbeat job，验收须有其余三轮全 skipped 的 run 证据，防误触发全量烧 D1。
5. FAIL 语义三套不同（daily always 不 exit / weekly exit 非零+20 分钟超时 / adsb 无 FAIL 旗）：逐 job 原样搬运，不统一语义。
6. 私仓 commit 竞态真冲突已实证（2026-11-28 run 46142959063 push 被拒）：两边 rebase-retry 3 次原样保留，禁止把 adsb 串到 harvest 后消竞态。
7. ingest 并发：源清单不重叠（gba_* 永不进 daily），源清单逐字不变 + round_id×source 幂等 + 批次账记起止时刻，防 D1 行读叠加。
8. 额度：条件跳过 job 不计费，真风险是 heartbeat 误触发与新旧 schedule 同挂双点火 → 单 commit 切换、禁同挂超一轮、旧文件 disable 观察一周后删。
硬前置不变：GBA 自动首轮 schedule 证据落账（2026-12-28 16:00 复查）前 weekly 原文件一字不动；取消旧定时器施工前报掌舵人确认。

### CF 免费额度量化（不烧额度）
- 新融合方式朴素实现日增约 1,700 次调用，占 Workers 10 万次/天的 1.7%（每分钟 tick 1,440 次为最大项，三轮 ingest 约 75 次/天）；省额度设计用精确 cron 表达式替代每分钟 tick 可压到约 100 次/天（0.1%）。
- D1 基线：2026-12-27 读 987,693（19.8%）、写 8,273（8.3%）；融合增量读约 28,800 行/天（0.58%）、写数百行/天（<1%），可忽略。KV 写仅 1,000/天，热状态禁用 KV。
- 真大头是现役工作室 2 分钟同步约 9,400–14,400 次/天（9–14%），为融合新增 6–8 倍；瘦身（publish 源树移出全量备份、无变化不 publish）可压到约 1,500 次/天，改同步结构须掌舵人点头，未动。
- 省额度六件：精确 cron、一轮一包 ingest 哈希未变不写、判定器四结论物化落表供数口只读 1 行+边缘缓存、同步瘦身、KV 不做热状态、供数口按类边缘缓存。

### 增源四步（新加采集源适用本方案）
新源只做四件事，不改定时器/融合层/四系统：①源账加一行；②分类三轴填好（主题类×ISO 地理×层级）；③三源三角锁验真；④挂到对应轮次与会员档位。判定器自动算可采/可供/可售/可研判四结论。承 2026-12-25 自动化获取律：增源只改队列，不逐源手工派单；源数增长只多入库调用，额度已算过吃得下。首装首抓、付费源仍归掌舵人放行。

### 分件报告索引补充
- 定时稳定性对比 S5h：mesh/design/timer-stability-compare-20261228.md（f70a7db98）
- 三合一冲突审计 S5j：mesh/design/three-timer-merge-conflict-audit-20261228.md（0221efa54）
- CF 免费额度量化 S5k：mesh/design/cf-free-quota-quantify-20261228.md（223c19d81）

### 记录对齐清单（2026-12-28 12:00 掌舵人令原文修改对齐）
口径唯一：四系统（大脑/总线/会员/驾驶舱）不另起第五；GitHub非系统、仓库登记册进Skill；数据源大脑节（目录卡/炼金/指针/引用等级）+总线器官（源账/判定器/供数口）；一主一备一哨（CF主/GitHub兜底/本地哨）；分类17类三轴×炼金L0–L5双轴对接四档会员。
- 仓库图纸：本件为全链正本；brain/bus/membership/cockpit四本蓝图各补数据源节对齐；分件报告S5–S5r索引见上。
- Wiki：本件双份同版（md5对版），改记录先改仓库、Wiki同步同版，不许只改Wiki；Wiki是摘要索引非正本。
- Skill：flash-ignition/REPO-REGISTRY.md为仓库登记册本体，WORK-CHECKLIST指针；本地与nexus-skills双份同版，指挥官回读待验不冒充同版。
- 大脑指针：炼金91b7698e/阿拉丁主档fa70e15b只引用；核心篇待embedding恢复指挥官亲写，不冒充已入脑。
- 工作清单：四系统+仓库登记册+数据源全链指针齐，醒来读清单→拉仓头→核实物。

## 数据类型售卖链与三表（2026-12-28 掌舵人定，CMD014–CMD018 整批记录）

### 掌舵人原话（逐字入节）
- 17:04「数据统一了定时触发，剩下的就是数据分类，这样以后不管添加多少数据源也能归类好」
- 17:05「然后我们根据数据类型变成不同的能力也可以分类好给用户接入」
- 17:08「兄弟，数据类型是卖的，我们根据之前的会员等级给用户选择」
- 17:09「如果我们不卖数据，我们就没有价值了」
- 17:10「嗯，数据是接总线，然后再接到会员等级里面，让用户选择」
- 17:12「这个要不要记录到数据源的仓里面还有Wiki里面」；17:13「我们要把这个数据分类和数据链的方式和对应的会员等级都记录好」；17:14「数据源在哪个仓库开始分类的都记录好」；17:16–17:17「我们现在有没有教育类的数据啊？」「是不是都是发达国家的？还是怎样的」「嗯，我们要全球都有」「这样方便我们以后拓展市场」；17:18「嗯，到时我们还要在驾驶舱搞一个知识教学的栏目的」

### 链（CMD013 钉死）
统一单 cron 采集（采集 schedule=1）→ CMD010 分类闸（四字段必填＋桥接或具名保留二选一，未分类=0，加多少源都能归类）→ 登记册 19 行数据类型（桥 200/214，余 14 具名保留）→ 数据接总线 gw（神经与供给口，不直连用户、不另开平行通道）→ 总线接到会员等级（判定在会员系统、总线只拉线核验 can_use，四档定 quota/depth，价格保留掌舵人）→ 用户按等级选择数据类型（卖的单位是数据类型，5 能力包只做目录分组，超 quota 具名拒，单类加购只留开关位）。
禁项：绕总线直供、判定回总线、按源碎卖、能力包整包强卖皆不许；INTERNAL_ONLY 11 卡／HOLD 3 卡不进链，军师 API 不卖，通话／矩阵社交 OFF_RESERVED 不进链，用户钥匙存用户层。硬闸：sellable=0、charging=false、price=null、purchasable=false、supply_ready 恒 false、三锁 0/19（分母照 CMD009 对账，主体提交 550816110）、真数 0/118 不翻，未部署不开卖不收费。

### 表一 数据分类对应表（卡主类 17 闭集 → 登记册 19 行数据类型，带出处）
分类正本仓＝gonghailink/Second-Brain；卡面路径＝executor/semantic/*-catalogue-card.json（213 件单卡）＋ executor/semantic/catalogue-card.json 内嵌 cards[]（arxiv-api 漏检教训：内嵌卡也须分类，补齐提交 19f762dfc）；起始提交 ac64e7a20（2026-12-28，213 卡写 category_primary/category_secondary/geo_code/level 四字段，未分类 213→0）；台账重算 574ef150a（214 卡→127 源、冲突 0、127/127 源已分类）；登记册 src/lib/data-category-registry-core.ts（17 行扩 19 行提交 b2a15b1aa，seq18 corporate_registry／seq19 environment_climate）；桥 src/lib/data-card-tier-bridge-core.ts。

| 卡主类 | 登记册行（seq） | 卡数 | 桥提交（出处） |
|---|---|---:|---|
| 政府公共 | governance（17） | 160 | B1 34d7bc44a（portal 卡封顶 headline，不冒充主题深数据） |
| 教育科研 | education（9） | 9 | B2 7c2d54b9 |
| 经济财政 | gdp_per_capita（7） | 7 | B3 63bdb5d3 |
| 劳动就业 | gdp_per_capita（7，带来源标签） | 2 | B11 ff0185354 |
| 健康医药 | health（8） | 5 | B4 b3c952ac |
| 人口社会 | population（10） | 4 | B5 15a0d04f |
| 能源 | energy（11） | 3 | B6 a4c2aa7d |
| 农业食品 | food（12） | 2 | B7 0f1035f8 |
| 贸易 | trade（13） | 2 | B8 8d106331 |
| 企业法人 | corporate_registry（18） | 4 | B9 b2a15b1aa |
| 环境气候 | environment_climate（19） | 2 | B10 d74de0990 |
| 小计已桥 | 10 行有卡供料 | 200 | B1–B11 |

具名保留 14 卡不进可售面（理由＋放行条件）：INTERNAL_ONLY 11——人道灾害 3、地理空间 3、文化图书 3、通用知识图谱/网页语料 2：只作内部底座／信号，不作售卖引用（引用分级拟表随 B9 批，待指挥官落字）；放行须指挥官落字扩行或改判＋许可与三锁过闸。HOLD 3——生物生态 2、新闻事件 1：许可／新鲜度／引用分级未定先扣住；放行须许可亲核＋分级落字。次类只暴露不授权（CMD005/010），不靠改次类蹭行。
登记册余 9 行无卡供料具名标 gap 不垫数：ai_compute（1）、sovereign_credit（2）、wealth_migration（3）、livability（4）、happiness（5）、freedom（6，带 us_perspective 标签）、military_spending（14，SIPRI license_blocked，封顶 headline 不可供）、innovation_patents（15）、cross_border_finance_debt（16）。19 行恰一售卖单位，5 能力包只分组（经济金融／贸易产业／资源环境／社会民生／治理安全，映射出处 src/lib/data-type-sale-unit-core.ts，CMD012 提交 54d176d09）。
闭合式：200 已桥＋14 具名保留＝214 卡；未分类=0；新源过 CMD010 四字段闸（主类 17 闭集内、次类 null 或闭集内且≠主类、geo_code 合式、level 三选一）桥到行即自动入表，拒绝的卡不入台账不计数不进桥。

跨仓出处审计（CMD016，2026-12-28 亲核）：照 REPO-REGISTRY 六仓逐仓核 git 树路径（catalogue-card／classification／category-registry／card-tier-bridge 关键词）——octafuse-gateway、nexus-skills、nexus-membership、Davflare、aladdin-data 五仓均无分类正本或分类副本路径命中，具名结论「无分类正本，仅指针/消费」；分类正本只在 Second-Brain。Skill 仓 skills/flash-ignition/WORK-CHECKLIST.md 只记指针不记正本，Wiki 只记摘要指回正本：一处正本、多处指针。

### 表二 数据链对应表（每段载体／判定方／具名 blocker／出处）
| 段 | 载体（仓/路径） | 判定方 | 具名 blocker | 出处 |
|---|---|---|---|---|
| 采集 | Second-Brain `.github/workflows/aladdin-collect.yml` 单 cron `13 * * * *` 内部分轮（adsb 每小时、daily 12h 窗约北京 08:13/20:13） | 统一点火器 | 首 schedule 运行未证不冒充（17:13 首 tick 三核照 CMD008） | 提交 b51e21e67（同提交删 adsb/daily 旧两条；GBA weekly 已删、数据源取消不记录大湾区） |
| 分类闸 | Second-Brain `src/lib/data-source-card-classification-core.ts`＋桥 `data-card-tier-bridge-core.ts` | 分类闸 | 未分类／未桥／静默未桥具名拒 | CMD010（mesh/events/2026/12/28/CMD20261228010.json） |
| 数据类型 | 登记册 19 行 `src/lib/data-category-registry-core.ts` | 登记册 | gap 行／license_blocked 行可展示不可售 | CMD011 分组／CMD012 售卖单位（信件同目录 011/012） |
| 接总线 | 总线 gw（octafuse-gateway）供给口，只拉线核验 can_use，不判 quota | 总线只供给核验 | 绕总线直供禁 | CMD013 链（信件 013） |
| 会员等级 | 会员系统判定 quota/depth，配置驱动不写死 | 会员系统 | 超 quota 具名拒／等级不足 | CMD012，配置面 `src/lib/data-type-sale-unit-core.ts`（54d176d09） |
| 用户选择 | 驾驶舱按等级选数据类型，5 包只分组 | 用户 | 单类加购只留开关位 price=null | CMD012/013 |

### 表三 会员等级对应表（quota/depth 配置驱动，价格保留掌舵人）
| 档 | quota | depth | 出处 |
|---|---|---|---|
| free | 全 19 类目录 | headline | `data-type-sale-unit-core.ts` DATA_TYPE_TIER_DEFAULTS（54d176d09） |
| entry | 选 1 类 | deep | 同上 |
| medium | 选 5 类 | deep | 同上 |
| advanced | 全 19 类 | deep_api（MCP/API 面） | 同上 |
superset 含低档所选；超 quota 具名拒，单类加购只留开关位；价格栏只写保留——price=null、purchasable=false、charging=false，首收须掌舵人放行＋法律审查，表内不落价目。quota/depth 数值配置可调不写死（掌舵人可改）。

### 驾驶舱知识教学栏目预留（CMD017，掌舵人 17:18 令）
栏目位「知识教学」预留灰显 OFF_RESERVED，管理员同灰显不走后门，点开只显「筹备中」具名 blocker（knowledge_teaching_off_reserved／education_supply_not_ready／three_locks_0_of_19／true_numbers_0_of_118／cockpit_not_deployed），无假课程假数据。供料只走既定链：education 行→总线 gw 供给→会员等级 can_use→用户按等级选择；三槽：教育统计（UNESCO UIS＋P0 补源）、科研文献 8 卡、国家级 EMIS（补到再入不垫数），每槽带来源/新鲜度/geo、gap 具名。会员对应照表三（free headline、entry 选教育 deep、medium/advanced 照 quota/depth）。实物：src/lib/cockpit-knowledge-teaching-core.ts＋test/unit/cockpit-knowledge-teaching-core.test.ts，提交 3520bfe6e，测试 8/8；未部署不开卖，开关保留掌舵人。教育 P0 全球补源（CMD018）设计与覆盖实数见 mesh/design/education-p0-global-coverage-20261228.md（整批交付信带实数，未交付不冒充全球已覆盖）。

### 知识教学融合会员（CMD021，掌舵人定版）
知识教学栏目融合进现有会员系统，**不单独搞教学会员**：无教学专属档位/开关面，栏目权限随现有四档（free/entry/medium/advanced）走，会员系统判等级、总线只拉线核验 can_use；与上节 CMD017 栏目预留同链（education 行→总线→会员等级→用户选择），不另起售卖单位。判定核 `src/lib/knowledge-teaching-membership-core.ts`（四档全映射、separate_teaching_membership=false、未知档含假想 teaching 档具名拒），测试 `test/unit/knowledge-teaching-membership-core.test.ts` 钉死。硬闸不变：栏目未开通、未部署、未开卖，sellable=0、price=null、purchasable=false、charging=false、supply_ready=false、三锁 0/19、真数 0/118 不翻；开通/价格/首收归掌舵人保留域。

### 教育 P0 全球覆盖实数（CMD018，2026-12-28 官方 API 探针，样本非全量入库）
设计正本 mesh/design/education-p0-global-coverage-20261228.md（19,332B，提交 499c4c7da）。世行 WDI（分母 217 经济体）：小学毛入学 ≥2020 有值 196 国、教育支出占 GDP 184 国、失学率 181 国、成人识字 109 国；净入学与中学生师比世行面最大年份 2019 断更，须 UIS 直采补。UIS 口径锚（NATIONAL 241、指标 5,556）：2015–26 有值 GER.1 209 国、失学 ROFST.1.CP 197 国、师生比 PTRHC.1 204 国、教育支出 XGDP.FSGOV 190 国、完成率 CR.1 162 国、成人识字 132 国。UNICEF SDMX 教育 6 流，其 UIS 转发与 UIS 同源不双算，独有价值在财富/城乡拆分与学习面。切片设计：新增 worldbank-education-slice＋unicef-education-slice 两切片卡、unesco 存量卡扩面，源台账 127 不变、卡面 214+2=216、education 行 9+2=11，原卡不动不双算（设计稿内「127+2=129」为笔误，以本行闭合式为准，施工前订正设计稿）。许可：世行 CC BY 4.0、UIS CC BY-SA 4.0（SA 传染登记）、UNICEF 统一许可未亲核明文只内部用；三源可卖恒假。未全量入库，不冒充全球已覆盖；待补：UNICEF 逐流许可、缺失国全名单落卡、ISO3 三源对照、切片卡施工入统一单 cron。
