# 会员管理员可视化施工报告 2026-12-28 18:57
判定：过（本地实物）· 登录+用户列表跑通；未部署不冒充生产可见。

## 实物
- app.py 9,279B sha256 9100daa8…：stdlib 服务器，/login /users /api/users /logout /health
- verify.py 2,937B：亲跑 16/16 exit=0（未登录跳转/API401/错密码/非管理员拒/管理员登录/
  cookie HttpOnly/列表/筛选/API硬闸/退出后 session 死）
- login.html 1,453B、users.html 3,016B：本地 curl 实抓（login 200、POST 302、users 200）
- 复用 MemberOverview 只读面（其 verify 21/21），样本 5 用户，付费开通 3

## 边界
本地样本演示，未部署、未接生产库，deployed=False sellable=0 charging=false，真数0/118。
下一步生产：正式鉴权+生产实时回读+部署，等掌舵人放行；演示密码仅本地。

## 2026-12-28 19:01 主席带线续建
- 新增会员详情页 /users/<id> 与 /api/users/<id>（不存在 404 具名）
- 新增管理员审计日志 /audit（登录/看列表/看详情入账，本地内存）
- 用户列表支持 status 筛选，邮箱可点进详情
- verify 16/16 -> 22/22 exit=0；app.py 12411B sha256 a610b2e0
- 边界不变：本地样本，未部署，未接生产库，sellable=0 charging=false，真数0/118未翻

## 2026-12-28 19:03 主席带线下一件：数据类型配额面（图纸 CMD012/013）
- 新增 /data-types 与 /api/data-types：登记册19行，售卖单位=数据类型，
  已桥接10行实名/200卡闭合，gap9行灰显不可选（实名待登记册同步，不编名），
  INTERNAL_ONLY/HOLD不入售卖面；链 数据源→分类→总线gw→会员等级→用户选择。
- 四档配额：free全19 headline深选0 / entry选1 deep / medium选5 deep /
  advanced全19 deep_api，高档含低档；会员判定，总线只核验（口径写死页面）。
- validate_selection：超配额/gap/未知/重复具名拒绝，不静默截断。
- 会员详情页加深选配额/深度/已选数据类型（样本）。
- verify 22/22 -> 31/31 exit=0；app.py 18237B sha256 b94500f2；data-types.html实抓页。
- 边界不变：本地样本，未部署，未接生产库，sellable=0 charging=false，真数0/118未翻；
  生产正式鉴权+实时回读+部署等掌舵人放行。

## 知识教学选择面 2026-12-28
- /teaching + /api/teaching：国家(16配置样本)×年级(10)×科目(9闭集)=1440格，点亮0灰显1440闭合。
- OFF_RESERVED灰显筹备中、管理员同灰、融合会员不单独收费；free headline、entry/medium须深选education、advanced deep_api，供给未到恒灰零假课程。
- 教育供给全球卡9/国家卡0/年级科目粒度0具名；未知国家/年级/科目具名拒绝。
- verify 40/40 exit=0。本地样本未部署 sellable=0 charging=false 真数0/118未翻。

## 生产回读适配器 fail-closed 预备 2026-12-28 19:05
- 新增 prod_readback.py 4,437B sha256 f7e466fa… + /prod-readback + /api/prod-readback（登录后）。
- 三门全关默认：无掌舵人放行标记/无https地址/无令牌 -> 具名拒绝零请求；
  回读失败/载荷不合规/自称sellable>0或charging -> 具名拒绝，绝不回退样本冒充生产；
  令牌只从环境读进请求头，不进日志/返回值/页面；会员地址不硬编码不暴露。
- verify 40/40 -> 48/48 exit=0（新增8项：无放行/http拒/失败无回退/注入传输通/
  sellable自称拒/未知档拒/页面具名卡点/API硬闸）；app.py 27,744B sha256 67fb5d18…；
  prod-readback.html 1,466B 本地实抓200。
- 边界不变：未接生产、未部署，sellable=0 charging=false 真数0/118未翻；
  放行后设三环境项即接线，正式鉴权+部署仍等掌舵人。

## 驾驶舱接三面 2026-12-28 19:06
- 新增 /cockpit + /api/cockpit：全息贾维斯本地壳，中心大脑+七引擎星，
  同界面聚合会员（总用户/付费开通/四档/生产回读卡点）、数据类型
  （19行/200卡/gap9/售卖单位/链）、知识教学（1440格点亮0灰显1440/
  OFF_RESERVED/融合会员）三面契约，互链导航入三面页。
- 预留灰显：知识教学/通话/矩阵社交 OFF_RESERVED，管理员超集同路同灰。
- verify 48/48 -> 56/56 exit=0（新增8项）；app.py 32,041B sha256 5890a6fc…；
  cockpit.html 本地实抓200。
- 边界不变：本地样本壳未部署、未接生产，sellable=0 charging=false
  真数0/118未翻；驾驶舱完成+掌舵人亲看+放行才部署。

## 驾驶舱内会员购买面 2026-12-28 19:07
- 新增 /cockpit/membership + /api/cockpit/membership：四档目录
  $0/$15/$35/$70（tiers单源经总览派生，不另抄）、存储/源/设备/群配额、
  数据深选配额一屏；改档预览 dry-run 算价格差/配额/权益增减/数据配额，
  applied=false 不落档。
- 图纸硬口径落面：只在驾驶舱内买、无独立购买页（/buy /purchase
  /checkout /shop 全部404具名）、会员地址不暴露、会员判定总线只核验。
- 结账关死 fail-closed：POST /cockpit/membership/checkout 403
  charging_not_released，绝不改档不收费（verify 实测档位未变）；
  卡点具名 charging_not_released/cockpit_not_deployed/
  production_membership_not_switched/legal_review_pending。
- verify 56/56 -> 70/70 exit=0（新增14项）；membership-shop.html 实抓页。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false 真数0/118未翻；首次收费等掌舵人放行+法律复核。

## 两内部群面 2026-12-28 19:07
- 新增 /cockpit/groups + /api/cockpit/groups + POST 本地消息：
  日常协同群/开发群，掌舵人+DeepRhys+六弟同在两群，掌舵人可见可发；
  ERP可视化仅内部；会议/开发模式可切换，各AI记忆分开，角色范围用户指派，
  团队提示=灵魂宣言无刚性提示词。驾驶舱页/API已互链聚合。
- 与矩阵社交分开：矩阵社交仍 OFF_RESERVED；本面未部署、非实时，
  消息只入本地内存样本，未知群/模式/空消息具名拒绝。
- verify 70/70 -> 80/80 exit=0（新增10项）；app.py 46,272B sha256 c2904e6a…；
  groups.html 2,557B 本地实抓200。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  真数0/118未翻；实时接线+部署等驾驶舱完成、掌舵人亲看放行。

## 个人中心与通用设置 2026-12-28 19:08
- 新增 /cockpit/settings + /api/cockpit/settings：个人中心（称呼默认主人/
  账号/角色/档位/状态/存储用量配额/账号表）与通用设置一面，驾驶舱互链聚合。
- 语言：发达国家语言集+中文共12种，默认英文，一个按钮切换；
  改语言/称呼本地样本落面，未知语言/空称呼具名拒绝。
- BYO-Key：一个输入口带提示，Claude 与 OpenAI 兼容两接口自动识别，
  错配具名拒绝；钥匙存用户层不进总线、会话级——本地面只校验格式即丢弃，
  不存值、不回显、不入审计（verify 实测假钥匙不在响应/页面/审计）。
- 改密码关死 fail-closed：POST 403 production_auth_not_switched，不落面。
- verify 80/80 -> 92/92 exit=0（新增12项）；app.py 55,591B sha256 2518ca8f…；
  settings.html 2,922B 实抓页。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  真数0/118未翻；正式鉴权+钥匙用户层存储+部署等掌舵人放行。

## 线图两类 · 十二图自选 2026-12-28 19:08
- 新增 /cockpit/charts + /api/cockpit/charts：①母体基础线图（大脑星点/
  数据类型桥接卡数/四档人数/八维判定样本）②用户自添加线图（稳定币/
  加密货币样本，未接通具名），两类同等自选，驾驶舱互链聚合，
  管理员超集同路同面。
- 十二图闭集任意切换：折线/柱状/环图/散点/热力/K线/八维雷达/桑基/
  地图热区/关系网络/日历热力/漏斗；形状推荐按数据形状（ohlc→K线、
  eight_dimension→八维雷达等），未知图/类具名拒绝。
- 偏好服务端记忆（本地样本）：POST preference 保存后回读一致。
- 八维判定色（过绿/待补黄/不过红）+来源+新鲜度每数据集必带；
  样本/未接通具名，不冒充实时。
- 用户自添加源登记：https具名校验、pending_verify未接通不抓取；
  用户钥匙存用户层不进总线，本地只校验即丢弃，不存/不回显/不入审计。
- 只查看分析不碰交易托管：POST trade 403 view_only_no_trading_custody。
- verify 92/92 -> 105/105 exit=0（新增13项）；app.py 68,929B
  sha256 5a7a8f9e…；charts.html 5,908B 本地实抓200。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  真数0/118未翻；用户源真接通+部署等掌舵人放行。

## 驾驶舱媒体面 · 音乐/视频/地图/语音 2026-12-28 19:09
- 新增 /cockpit/media + /api/cockpit/media：音乐/视频/地图/语音四件，
  本地样本具名 fresh=false，驾驶舱页/API互链聚合，管理员超集同路。
- 地图只用本地标记不引外部瓦片；语音只做本地文本指令解析
  （打开线图->/cockpit/charts，executed=false），不开麦克风；
  通话 OFF_RESERVED 灰显管理员同灰。
- 偏好服务端记忆（本地样本）：种类/音量0-100/静音，越界具名拒绝；
  未知媒体种类具名拒绝。
- 用户媒体源登记：https具名校验、pending_verify未接通不抓取；
  用户钥匙存用户层不进总线，本地只校验即丢弃，不存/不回显/不入审计。
- verify 105/105 -> 118/118 exit=0（新增13项）；app.py 78,104B
  sha256 1aa35587…；media.html 3,253B 本地实抓。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  真数0/118未翻；媒体源真接通+部署等掌舵人放行。

## 动态皮肤 · 锁屏（2026-12-28 续建）
- 新增 `/cockpit/appearance` + `/api/cockpit/appearance`：四皮肤闭集（贾维斯玻璃/深空星图/极光流光/极简浅光），动态玻璃，中心大脑永不换；玻璃/光强/旋转/星点 0–100 用户可调，偏好服务端记忆（本地样本），未知皮肤/越界具名拒绝。
- 锁屏：POST lock 后 `/cockpit` 只显锁屏页（会员面不露），unlock 恢复；每日解锁提醒开关入偏好，管理员超集同路。
- verify 130/130 exit=0（原118/118，新增12项）。本地样本未部署，sellable=0、charging=false，真数0/118未翻；皮肤资产真接通与部署等掌舵人放行。

## 矩阵社交输入按钮预留面 2026-12-28 19:11
- 新增 /cockpit/matrix + /api/cockpit/matrix：多AI开会默认关闭、高级功能，
  OFF_RESERVED灰显、管理员同灰；入口在驾驶舱输入按钮，自家大脑优先、默认私密。
- 用户自带Key AI开通后可拉入群聊：Key存用户层不进总线、知识库可见范围用户划定、
  第三方AI标明身份/受限/可审计/可移除；三圈平台握开关审核/厂商审核开/用户付费开通，
  价格保留掌舵人 price=null。
- 开通/邀请/发消息三POST全部403 matrix_social_off_reserved fail-closed，
  enabled=false applied=false；驾驶舱页/API互链聚合。
- verify 130/130 -> 138/138 exit=0（新增8项）；matrix.html本地实抓。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false purchasable=false
  真数0/118未翻；开通等掌舵人令+价格定案。

## 开发者市场面 2026-12-28 19:11
- 新增 /cockpit/market + /api/cockpit/market：商店=会员系统、市场=开发者市场；
  任何有能力的厂商能力+合规过审接入，只接接口不在母体托管/审计用户产品；
  平台抽成10%、冻结7天，不融资、不收广告费，驾驶舱页/API互链聚合。
- 类目闭集 data/ai/tool/app；草稿登记 pending_review 未上架、price=null，
  未知类目/非https/重复名具名拒绝。
- 买卖/提现 POST 403 market_not_open fail-closed，applied=false。
- verify 138/138 -> 149/149 exit=0（新增11项）；market.html本地实抓。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false 真数0/118未翻；市场开通等掌舵人放行+法律复核。

## 万物接口面 2026-12-28 19:12
- 新增 /cockpit/things + /api/cockpit/things：一人一个大脑节点，手脚类目闭集
  phone/vendor_ai/pc/device/robot 接总线公共层，总线永不暴露；
  大脑判断、手脚执行，不可逆须确认；只建机器人大脑接口不建身体。
- 接口 MCP+API、OAuth优先，用户钥匙存用户层不进总线（本地只校验即丢弃，
  不存/不回显/不入审计）；权限开关随会员等级，判定在会员系统、总线只核验。
- 登记 pending_verify 未接通，重复名/未知类目/未知范围/非https具名拒绝；
  指令预览 dry-run 不执行，范围不足具名；执行 POST 403 things_not_connected。
- verify 149/149 -> 163/163 exit=0（新增14项）；app.py 106,285B
  sha256 f9d811eb…；things.html 2,746B 本地实抓200。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false 真数0/118未翻；真接通等掌舵人放行。

## ERP工单半自动三档面 2026-12-28 19:13
- 新增 /cockpit/erp + /api/cockpit/erp：半自动三档 auto_draft/human_confirm/
  manual_only，张力明标、掌舵人一句话可推翻改全自动、现行不擅自全自动，
  每档须人工确认；ERP可视化仅内部，驾驶舱页/API互链聚合。
- 工单拟单草稿（部门/优先级/档位/实时分级闭集，未知/重复具名拒绝，
  全自动档位具名拒绝），路由预览不执行，执行 POST 403 erp_not_deployed。
- 实时分级秒级/分钟级/批处理；事件层统一经总线、禁逐事件写D1
  （逐哨封顶1000行/日）；现行2分钟轮询不冒充真实时。
- verify 163/163 -> 176/176 exit=0（新增13项）；erp.html本地实抓。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false 真数0/118未翻；全自动与部署等掌舵人放行。

## 数据炼金售卖部面 2026-12-28 19:13
- 新增 /cockpit/alchemy + /api/cockpit/alchemy：售卖单位=数据类型，
  同一数据炼金阶梯 L0-L5（原始目录/清洗对齐/指标派生/跨源融合/
  判定标注/智能体接口）分层；链 数据源→分类→总线gw→会员等级判定→
  用户选择，会员判定、总线只核验，驾驶舱页/API互链聚合。
- 登记册19行，已桥接10行200卡为产品行，gap9行灰显不可卖不凑数；
  INTERNAL_ONLY/HOLD不入售卖面，军师API不卖，通话/矩阵不入链；
  三锁0/19、供给未就绪、炼金指标7登记未运行核验、交易0。
- 智能体转售走母体开关（现关），平台分成60%起、目标70%；
  草稿登记 pending_review 未上架，重复/gap/未知类型/层级/渠道具名拒绝；
  分层预览 dry-run 只算档位深度不落单。
- 售卖/转售/结算 POST 403 alchemy_sales_not_open fail-closed。
- verify 176/176 -> 192/192 exit=0（新增16项）；app.py 125,898B
  sha256 be01a816…；alchemy.html 4,471B 本地实抓200。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false price=null 真数0/118未翻；开卖等掌舵人放行+法律复核。

## 军师内部面 2026-12-28 19:14
- 新增 /cockpit/junshi + /api/cockpit/junshi：军师双势四层
  个人判官/普通公司/上市公司/国家八维，全部引擎与数据经总线gw汇入、
  总线不暴露；观势唯一问答、团队内部永不公开、最终拍板归掌舵人；
  八维只在管理员/团队面；方向链 数据→八维融合→仲裁→掌舵人拍板，
  驾驶舱页/API互链聚合。
- 军师 API 不卖、只卖数据；宝贝46登记≠复用（复用核验0）、
  首十真盲测0/10未做、三能力未应用 run_ready=false、Sentinel审计闸在位；
  用户数据只用经同意的去标识聚合；军师真数0/31。
- 内部简报登记 pending_arbitration、判定恒待补，层/输入闭集、
  未知/重复/空标题具名拒绝；仲裁预览 dry-run 只排链不下判定；
  问答/执行/售卖 POST 403 junshi_not_online fail-closed。
- verify 192/192 -> 207/207 exit=0（新增15项）；app.py 135,524B
  sha256 9f7d52e8…；junshi.html 2,973B 本地实抓200。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false price=null 真数0/118未翻；上线等真盲测+掌舵人放行。

## 意义引擎检索面 2026-12-28 19:14
- 新增 /cockpit/meaning + /api/cockpit/meaning：检索多方式融合
  （关键词BM25/实体/时间/地理/关系/语义嵌入/全语言翻译网关），
  多源并行、跨源对齐去重、证据排序、矛盾与缺信号判定、八维仲裁、
  结果可追溯；驾驶舱页/API互链聚合，管理员超集同路。
- 全语言翻译网关：查询转各源语言并行检索，证据对齐后以用户语言回答，
  保留原文与语言标签、翻译不冒充原文，权重按权威语言与使用人数；
  合法门 only（官方API/MCP/RSS/sitemap/镜像开放数据/档案/授权浏览器），
  不绕过不伪造；采集经总线gw自动触发入阿拉丁，GitHub只做队列/证据/镜像。
- 登记≠能力，delivered=0、chain_closed=0；跨席盲测23/32未过0.80不采用，
  同席分数不作验证；embedding DEGRADED不用临时模型；语义真数0/68。
- 查询登记 pending_retrieval 零结果不编，未知语言/方法/重复/空查询具名拒绝；
  预览 dry-run 只排多法+全语言路由、证据恒空判定待补；
  执行/售卖 POST 403 meaning_not_online fail-closed。
- verify 207/207 -> 221/221 exit=0（新增14项）；app.py 146,622B
  sha256 39e0819b…；meaning.html 3,273B 本地实抓。
- 边界不变：本地样本未部署、未接生产，sellable=0 charging=false
  purchasable=false price=null 真数0/118未翻；上线等盲测过线+掌舵人放行。

## 阿拉丁采集面（2026-12-28）
- `/cockpit/aladdin` + `/api/cockpit/aladdin`：统一单cron每小时:13、adsb/每日08:13/20:13轮、首tick未证、GBA取消、分类闸17闭集、214卡127源桥200/214余14具名、三锁0/19供给未就绪。
- 新源登记 pending_bridge 未入账未计数未采集；预览只排路由零样本；点火/执行/售卖403 fail-closed。
- verify 237/237 exit=0（原221/221，新增16项）；app.py 158,518B sha256 2b2dc556…；aladdin.html 3,311B。
- 边界：本地样本，未部署未点火，sellable=0、charging=false、真数0/118未翻。

## 总线gw面（2026-12-28）
- `/cockpit/bus` + `/api/cockpit/bus`：所有神经/API/MCP接总线、不直连不平行、判定在会员总线只核验can_use、永不暴露、用户钥匙用户层、双鉴权、生产bundle2026-12-27旧版新头未部署、D1结算额度生存线禁逐事件写。
- 路由登记 pending_review 未注册未部署；预览只排路由；注册/部署/执行403 fail-closed。
- verify 251/251 exit=0（原237/237，新增14项）；app.py 169,259B sha256 3ff00c15…；bus.html 3,414B。
- 边界：本地样本，未部署，sellable=0、charging=false、真数0/118未翻；部署等掌舵人放行。

## 大脑面（2026-12-28）
- `/cockpit/brain` + `/api/cockpit/brain`：四系统无第五、大脑调度一切不储存一切、文章=引擎/架构/方法改原文原地+D1回读、手工入脑机器上货架、四端脑/本地/GitHub/R2冷备闪念排除、灵魂宣言d9a3ccbb中心永不换、embedding DEGRADED不下载不用CF/临时模型脑写全阻书办268/0、用户数据主权、八维对外给答案不给钥匙。
- 对齐草稿 pending_alignment 未写入未回读；预览只排核验→改原文→回读；写入/发布/售卖403 fail-closed。
- verify 266/266 exit=0（原251/251，新增15项）；brain.html本地实抓。
- 边界：本地样本，未部署，sellable=0、charging=false、真数0/118未翻；脑写等embedding恢复亲写回读。

## 运行矩阵面（2026-12-28）
- `/cockpit/runtime` + `/api/cockpit/runtime`：团队=掌舵人+两席+大脑各引擎+两席线程编排成多个运行矩阵，两席足够不注册小号；主席控线并监控子线、不能子席控线偷懒、主席每轮先亲自施工带内容、只派单主线是假活；线跟真活不固定凑数、空槽挂等牌、交付即补、静默互敲；件数/心跳/复查不算开发，只认代码/测试/截图/采集源/生产回读/真数；双账 token×实物；三件套一入口一哨子一本账、哨子真空才敲、整批一信不自销账。驾驶舱页/API互链聚合，管理员超集同路。
- 线登记 pending_chair_line_control 未派单未执行无实物；矩阵/席位/实物种类闭集，未知/重复/空标题具名拒绝，刷件种类（count/heartbeat/recheck/summary）具名拒绝；预览只排主席控线→真活→实物证据→主席验收补位，判定待补；派单/执行/部署403 runtime_matrix_local_only fail-closed。
- verify 283/283 exit=0（原266/266，新增17项）；app.py 193,405B sha256 d7f86d1f…；runtime.html 3,909B 本地实抓200。
- 边界：本地样本，未部署、非实时调度，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；真调度与部署等掌舵人放行。

## 备份与存储面（2026-12-28）
- `/cockpit/backup` + `/api/cockpit/backup`：备份四证0/4（P1同步fail/R2滞后一日、P2解密凭据保留掌舵人、P3只留最新2份未执行旧包删除保留批准、P4条目半），冷备R2 `NexusPrime/brain-cold/`只留最新2份加密包、每日05:30 CST、闪念排除，仓内33包最新2026-12-28、R2七包最新2026-12-27、缺四日具名；存储Artifacts一人一仓免费到付费自动升级、R2冷备、GitHub采集神经/只读镜像，开关随会员等级不写死；用户数据主权隔离、管理员不看他人原始数据、只用经同意可撤销默认关的去标识聚合、非脱敏全量不用。驾驶舱页/API互链聚合，管理员超集同路。
- 任务登记 pending_proof 未执行未删未恢复，目标/种类闭集，未知/重复/空标题具名拒绝，删旧包/恢复覆盖/带凭据解密种类具名保留掌舵人；预览只排清单回读→哈希对账→证明闸→保留放行，判定待补；执行/删除/恢复/部署403 `backup_proofs_incomplete` fail-closed。
- verify 301/301 exit=0（原283/283，新增18项）；app.py 205,506B sha256 e35a7cdb…；backup.html 3,923B 本地实抓200。
- 边界：本地样本，未部署、未同步、未删除、未恢复，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；四证过关与删除/解密/部署等掌舵人放行。

## 通话预留面（2026-12-28）
- `/cockpit/call` + `/api/cockpit/call`：总开关OFF_RESERVED，语音/视频/群通话三面全关、管理员同灰不走后门、驾驶舱灰显占位；暂不搞VM、不租机不装机、不建账号、不买号码、不绑付费，CF Realtime只许免费试、没建应用没花钱；开通四闸掌舵人令+主机实价+全成本账+合规清单0/4齐才许拨；LiveKit只做媒体器官、治理不外交、媒体不进D1/大脑、事件统一经总线、2分钟轮询不冒充真实时。驾驶舱页/API互链聚合，管理员超集同路同灰。
- 计划登记 pending_gates 未开通未置备未拨号，面/种类闭集，未知/重复/空标题具名拒绝，租机/买号/建账号/绑付费/装机种类具名保留掌舵人；预览只排四闸核验链，判定待补；开通/拨号/加入/置备/部署403 `call_off_reserved` fail-closed。
- verify 320/320 exit=0（原301/301，新增19项）；app.py 216,271B sha256 f79f1d1d…；call.html 3,454B 本地实抓200。
- 边界：本地样本，未部署、未开通、未置备，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；开通等四闸齐+掌舵人放行。

## 安全合规面（2026-12-28）
- `/cockpit/safety` + `/api/cockpit/safety`：一邮箱一账号别名归一、不搞养号、不接微信；违规梯队警告/限制/暂停/封禁设计未执行、申诉人工复核、无申诉自动封禁关死；用户数据主权、管理员不看他人原始数据、只用经同意去标识聚合；第三方AI标明身份受限可审计可移除、不给总线凭据。驾驶舱页/API互链聚合，管理员超集同路。
- 案件登记 pending_review 未处置，类目/种类闭集，未知/重复/空标题具名拒绝，养号/多账号规避/微信/无申诉自动封禁/读用户原始数据种类具名设计禁止；预览只排证据→梯队→人工复核→申诉窗→放行，判定待补；处置/封禁/申诉裁决/部署403 `safety_not_deployed` fail-closed。
- verify 338/338 exit=0（原320/320，新增18项）；app.py 225,683B sha256 3cd20ef5…；safety.html 2,900B 本地实抓200。
- 边界：本地样本，未部署、未处置账号，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；上线等生产鉴权+法律复核+掌舵人放行。

## 引擎登记与三能力面（2026-12-28）
- `/cockpit/engines` + `/api/cockpit/engines`：引擎登记26四类闭合（数据处理12/判断8/手脚4/接口2），登记表未定版可能遗漏、主席补齐；三能力判断力/想象力/创作力只作连接边不新增节点，顺序数据先行→三能力运转→测试融合，12数据引擎映射想象力5/创作力3/判断力4、其余14不合并、最终仲裁在外。驾驶舱页/API互链聚合，管理员超集同路。
- 三能力未应用、run_ready=false、判定revise_first、试行未跑、槽位2备2缺、盲评人未命名、预算未呈掌舵人（上限48跑/384调用/576k token/2.4h）；只加器官不拆原件不绕过、开关默认关、试行失败不接线、整包导入禁止。
- 计划登记 pending_trial 未应用未接线，种类闭集，未知/重复/空标题具名拒绝，拆原件/绕过/默认开/失败接线/整包种类具名设计禁止；预览只排数据→三能力→盲测→融合审计→掌舵人放行，判定待补；应用/试行/接线/部署403 `engines_not_online` fail-closed。
- verify 355/355 exit=0（原338/338，新增17项）；engines.html本地实抓200。
- 边界：本地样本，未部署、未应用、未试行，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；试行与接线等盲评命名+预算呈报+掌舵人放行。

## 协同办公实时有状态面（2026-12-28）
- `/cockpit/office` + `/api/cockpit/office`：最新图纸一门四面聊天/通讯/办公/账本+五灯状态位；一根神经统一事件层经总线gw、总线不暴露不开平行通道；一张嘴通话媒体器官OFF_RESERVED、媒体不进D1/大脑；实时分级秒级/分钟级/批处理，事件层禁逐事件写D1逐哨封顶1000行/日，现行2分钟轮询不冒充真实时、信推仓即门铃；ERP半自动三档掌舵人可推翻全自动。驾驶舱页/API互链聚合，管理员超集同路。
- 计划登记 pending_event_wiring 未执行未实时，面/分级/种类闭集，未知/重复/空标题具名拒绝，逐事件写D1/冒充实时/平行通道/开通通话/媒体入D1大脑种类具名设计禁止；预览只排分级→事件层→总线→五灯→账本回执→放行，判定待补；开通/执行/部署403 `office_not_deployed` fail-closed。
- verify 372/372 exit=0（原355/355，新增17项）；office.html本地实抓200。
- 边界：本地样本，未部署、未实时、未接生产，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；真接线与部署等掌舵人放行。

## 网盘云端办公面（2026-12-28）
- `/cockpit/cloud` + `/api/cockpit/cloud`：工作台 workbench.333200.xyz/admin/（根Not Found正常）、网盘 cloud.333200.xyz、六按钮大脑/总线/会员/驾驶舱/Wiki/聊天摘要不带钥匙；三人聊天感知推送最近3天修复已建未部署；页面2分钟、Wiki/清单/交接/图纸每小时覆盖同步不冒充真实时；Davflare上游3.0.2合并保本地14提交永不丢弃、NEXUS-CUSTOM.md、登录/聊天/退出浏览器自测欠账；本地Skill账本正本、云端备份与回程办公不覆盖本地；Artifacts一人一仓、R2冷备、管理员不看他人原始数据。驾驶舱页/API互链聚合，管理员超集同路。
- 计划登记 pending_sync_verify 未执行未亲验，区域/种类闭集，未知/重复/空标题具名拒绝；丢本地14提交/按钮带钥匙/冒充推送上线/读他人原始数据/云覆盖本地账本/暴露总线种类具名设计禁止。预览只排本地账本→每小时同步→六按钮无钥匙→浏览器自测→放行，判定待补；开通/同步/部署403 `cloud_not_verified` fail-closed。
- verify 389/389 exit=0（原372/372，新增17项）；cloud.html本地实抓200。
- 边界：本地样本，未部署、未亲验云端上线，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；自测与部署等掌舵人放行。

## 许可与三锁面（2026-12-28）
- `/cockpit/licence` + `/api/cockpit/licence`：许可13闸22/22只是闸面过，签核草案不等于可卖、不等于点火；A8证据欠账不是卡面证据、B2闸扣、C2 share-alike选择未落字、D1整源停供永不一揽子放行，主席落字+掌舵人确认保留；三锁0/19供给未就绪商业双过0；链数据源→分类→总线gw→会员等级判定→用户选择、售卖单位=数据类型；未点火未首抓未注册，首次收费等掌舵人放行+法律复核。驾驶舱页/API互链聚合，管理员超集同路。
- 计划登记 pending_signoff 未签核未点火，区域/种类闭集，未知/重复/空标题具名拒绝；一揽子签核/签核即可卖/无令点火/无放行首抓/法律复核前开卖/强凑gap种类具名设计禁止。预览只排证据→签核草案→掌舵人确认→三锁双过→点火首抓放行，判定待补；签核/点火/开卖403 `licence_not_signed_off` fail-closed。
- verify 406/406 exit=0（原389/389，新增17项）；licence.html本地实抓200。
- 边界：本地样本，未部署、未签核、未点火，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；签核与点火等主席落字+掌舵人放行。

## 教育P0全球覆盖面（2026-12-28）
- `/cockpit/education` + `/api/cockpit/education`：教育9卡全GLOBAL、国家卡0、研究8卡、真教育统计仅UNESCO UIS 1卡，GLOBAL不等于各国均衡、不能称全球都有；P0三源World Bank教育指标面/UNICEF SDMX教育数据流/UNESCO UIS SDG4口径锚未采集，三源同名对照、指标子卡不重复计127源、原主分类不变次分类不授权；覆盖表国家/区域收入/最新年缺失/缺失国家具名未建，六缺口具名；只走统一单cron过分类闸，链教育行→总线gw→会员判定→用户选择；知识教学OFF_RESERVED灰显管理员同灰、融合会员不单独收费、零假课程。驾驶舱页/API互链聚合，管理员超集同路。
- 计划登记 pending_coverage 未采集未覆盖，区域/种类闭集，未知/重复/空标题具名拒绝；称全球已覆盖/假课程/重复计账/次分类授权/新定时/单独教学会员种类具名设计禁止。预览只排P0三源→三源对照→覆盖表→分类闸单cron→教育行链，判定待补；采集/点亮/开卖403 `education_p0_not_collected` fail-closed。
- verify 423/423 exit=0（原406/406，新增17项）；app.py 278,042B sha256 7de26c9d…；education.html 4,275B 本地实抓200。
- 边界：本地样本，未部署、未采集、全球未覆盖，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；P0真采集与覆盖表等六弟施工+主席回读，部署等掌舵人放行。

## 图纸导航总图面（2026-12-28）
- `/cockpit/blueprint` + `/api/cockpit/blueprint`：复杂先导航分类，四系统大脑/总线gw/会员系统/驾驶舱无第五系统，全部29面按系统与类（user/admin/internal/reserved）闭合导航；面数不是开发不是上线证据，只认代码能跑、生产回读与真数翻动。真数会员0/15、军师0/31、语义0/68、备份0/4合计0/118，三锁0/19、备份四证0/4、embedding DEGRADED书办268、语义盲测未过，缺口具名不藏；生产闸掌舵人放行/驾驶舱完成亲看/正式鉴权/生产回读/法律复核/首次收费放行现过0闸。驾驶舱页/API互链聚合，管理员超集同路，总线永不暴露不开平行通道。
- 计划登记 pending_blueprint 未部署未开卖，区域/种类闭集，未知/重复/空标题具名拒绝；称已部署/称可卖/藏缺口/第五系统/平行通道/暴露总线/面数算开发种类具名设计禁止。预览只排定位→分类→具名缺口→生产闸→回读才称，判定待补；部署/开通/开卖403 `blueprint_not_deployed` fail-closed。
- verify 440/440 exit=0（原423/423，新增17项）；blueprint.html本地实抓200。
- 边界：本地样本，未部署、未上线，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；部署等生产闸齐+掌舵人放行。

## 本地偏好持久层（2026-12-28）
- 新增 `state_store.py` 4,080B sha256 `60b5281a…`：可选
  `MEMBER_ADMIN_STATE_PATH` 白名单 JSON 原子写（临时文件+fsync+replace、0600），
  只存语言/称呼、线图、媒体、皮肤偏好；BYO-Key/session/锁屏永不落盘。
- `app.py` 294,062B sha256 `e8831e9b…` 接入四类偏好更新与启动恢复；
  未设路径保持原内存样本口径，损坏/未知/类型错误具名 fail-closed。
- verify 440/440 -> 449/449 exit=0（新增9项：原子保存/密钥键拒/未知段拒/
  bool体积拒/越界拒/子进程写入/文件无密钥锁屏/重启恢复/损坏关死）。
- 边界：本地可选持久层，未部署、未接生产用户层存储，
  sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻。

## 部署放行闸面（2026-12-28）
- `/cockpit/release` + `/api/cockpit/release`：部署六闸掌舵人放行/驾驶舱完成亲看/正式鉴权/生产实时回读/法律复核/首次收费放行现过0/6，全齐才许拨；会员只在驾驶舱内买、会员地址永不暴露、总线永不暴露、判定在会员系统总线只核验、永不双写、回滚开关MEMBERSHIP_JUDGE=bus|membership；本地实物清单app/verify/prod_readback/state_store四件字节+sha256实时计算，清单齐只证本地包完整、不等于已部署上线，部署后生产回读与真数翻动才算数。驾驶舱页/API互链聚合，管理员超集同路同闸，图纸总图面数29→30闭合。
- 计划登记 pending_release_gates 未执行，区域/种类闭集，未知/重复/空标题具名拒绝；无令部署/无法律复核收费/暴露会员地址/暴露总线/无回读称上线/跳正式鉴权/双写种类具名设计禁止。预览只排清单哈希→六闸核验→掌舵人放行→部署回读→真数才翻，判定待补；部署/切换/收费403 `release_gates_not_passed` fail-closed。
- verify 466/466 exit=0（原449/449，新增17项）；release.html本地实抓200。
- 边界：本地样本，未部署、六闸0/6，sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；部署等六闸齐+掌舵人放行。

## 管理面安全底座（2026-12-28）
- 会话默认8小时过期（`MEMBER_ADMIN_SESSION_TTL_SECONDS`限60–86400秒），
  登录轮换旧session、cookie带Max-Age+HttpOnly+SameSite=Lax，过期即删并401。
- 全部POST读体前过闸：`Sec-Fetch-Site: cross-site`与Origin/Host不一致
  具名403；非法Content-Length具名400；请求体超65,536B具名413。
- PUT/PATCH/DELETE具名405；全部响应带no-store、CSP、Permissions-Policy、
  Referrer-Policy、nosniff与DENY框嵌头。
- verify 466/466 -> 473/473 exit=0（新增7项）；app.py 307,509B
  sha256 c54e8d49…；verify.py 122,061B sha256 ca2ac80d…。
- 边界：本地安全底座，未部署、未接生产正式鉴权，sellable=0、
  charging=false、purchasable=false、price=null、真数0/118未翻；
  生产鉴权/实时回读/部署仍等掌舵人放行。

## 登录防爆破（2026-12-28）
- 同一来源+邮箱在300秒窗口内连续失败5次即锁定300秒；锁定期间即使
  密码正确也返回429与Retry-After，成功登录清零失败记录。
- 上限/窗口/锁定时长可由环境变量有界配置（3–20次、60–3600秒），
  非法值回退默认值；过期记录自动清理，记录表设10,000项上限防无界增长。
- 审计只记邮箱与失败数，不记密码；verify实测锁定、正确密码被拒、
  审计无密码、清锁后恢复登录。
- verify 473/473 -> 477/477 exit=0；app.py 310,730B
  sha256 8a4a6c58…；verify.py 123,277B sha256 1a80ceaa…。
- 边界：本地安全底座，未部署、未接生产正式鉴权，sellable=0、
  charging=false、purchasable=false、price=null、真数0/118未翻；
  生产鉴权/实时回读/部署仍等掌舵人放行。

## 审计哈希链持久层（2026-12-28）
- 新增 `audit_chain.py` 4,861B sha256 `773766ac…`：可选
  `MEMBER_ADMIN_AUDIT_PATH` 追加式 JSONL 哈希链（seq/ts/prev_hash/hash、
  fsync、0600），启动全链回读校验，篡改/损坏具名 fail-closed 阻启动；
  未设路径保持内存样本口径。记录只含事件/详情/操作者，
  永不记密码/钥匙/session。
- `app.py` 311,244B sha256 `07ebdb5f…` 接入审计链，审计页显序号与链哈希
  及落盘/内存模式；发布清单实物 4→5 件（含 audit_chain.py）。
- verify 477/477 -> 485/485 exit=0（新增8项：链链接/重启恢复/0600/
  无密钥/篡改关死/非法事件拒/损坏阻启动/记录带链字段）。
- 边界：本地可选持久层，未部署、未接生产审计存储，
  sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻；
  生产鉴权/实时回读/部署仍等掌舵人放行。

## 会员注册面（2026-12-28）
- 新增 `registration.py` 6,602B sha256 `ae3d01ad…` 与 `/register`、
  `/cockpit/registration`、`/api/cockpit/registration`：一邮箱一账号，
  加号别名全域归一、Gmail/googlemail 点号别名归一至 gmail.com；
  已有样本与待验证登记同归一邮箱具名拒绝，不搞养号、不接微信。
- 提交只登记 pending_email_verification、默认 free/user，
  account_created=false、email_sent=false、applied=false；弱密码、
  确认不一致、非法邮箱、重复别名、来源限流具名拒绝。密码只留
  PBKDF2 盐哈希，验证令牌只留哈希，公开/管理员 payload 与审计
  均不含密码或哈希。驾驶舱页/API互链聚合，图纸面30→31闭合，
  发布清单实物5→6件。
- verify 485/485 -> 498/498 exit=0（新增13项）；app.py 317,049B
  sha256 `23bc681c…`；verify.py 128,563B sha256 `86bbb8e6…`；
  register.html 2,383B 本地实抓。
- 边界：本地待验证登记，未部署、未发邮件、未创建正式账号，
  sellable=0、charging=false、purchasable=false、price=null、
  真数0/118未翻。正式注册等正式鉴权+邮箱验证接线+驾驶舱完成
  亲看+掌舵人放行。

## 用户数据主权面（2026-12-28）
- 新增 `privacy.py` 2,990B sha256 `4493e476…` 与 `/cockpit/privacy`、
  `/api/cockpit/privacy`：数据主权归用户、隔离存储，管理员不看他人
  原始数据，只用经同意的去标识聚合，非脱敏全量不用；聚合同意
  默认关、可随时撤销，非法同意值具名拒绝。
- 导出只登记类别/字节估算/哈希清单，`download_ready=false`，
  不冒充可下载；删除须确认词、只登记待身份与法律复核，
  `deleted=false`，执行删除 POST 关死 403。
- 驾驶舱页/API互链聚合，图纸面31→32闭合，发布清单实物6→7件。
- verify 498/498 -> 510/510 exit=0（新增12项）；app.py 322,907B
  sha256 `3fd37d48…`；verify.py 131,385B sha256 `514541d4…`；
  privacy.html 2,217B 本地实抓。
- 边界：本地样本，未部署、未接生产存储，sellable=0、
  charging=false、purchasable=false、price=null、真数0/118未翻。
  生产导出/删除等正式鉴权+生产存储+法律复核+掌舵人放行。

## 找回密码面（2026-12-28）
- 新增 `password_reset.py` 4,298B sha256 `77fb94a4…` 与 `/forgot`、
  `/cockpit/password-reset`、`/api/cockpit/password-reset`：提交只登记
  pending_email_delivery，邮箱存在与否返回同一结果防枚举，审计不记
  邮箱存在与否；不发邮件、不改密码，重置令牌只留哈希、30分钟过期、
  新请求作废旧令牌，来源限流具名拒绝。执行重置 POST 关死 403
  `password_reset_not_connected`。登录页加注册/找回入口，驾驶舱页/API
  互链聚合，图纸面32→33闭合，发布清单实物7→8件。
- verify 510/510 -> 519/519 exit=0（新增9项：公开页/API未登录拒/
  防枚举同一结果/非法邮箱拒/管理员闭合无令牌哈希/执行关死审计无令牌/
  管理员页/驾驶舱互链/API聚合）；app.py 328,909B sha256 `5ab05ec8…`；
  verify.py 133,727B sha256 `973a030e…`；forgot.html 2,092B 本地实抓。
- 边界：本地待投递登记，未部署、未发邮件、未改任何密码，sellable=0、
  charging=false、purchasable=false、price=null、真数0/118未翻。
  正式重置等邮件投递接线+正式鉴权+驾驶舱完成亲看+掌舵人放行。

## 邮箱验证面（2026-12-28）
- 新增 `email_verification.py` 4,195B sha256 `0caf6d8b…` 与 `/verify-email`、
  `/verify-email/resend`、`/cockpit/email-verification`、
  `/api/cockpit/email-verification`：接注册待验证登记，令牌只留哈希、
  24小时过期、单次使用（通过即清哈希），别名归一邮箱可验证；
  邮箱存在与否、令牌对错返回同一结果防枚举，审计不记邮箱存在与否
  与令牌。重发只轮换令牌哈希，邮件未接线不发送。
- 验证通过只登记 `email_verified_pending_release`，不创建正式账号；
  开通 POST 关死 403 `account_activation_not_released`。驾驶舱页/API
  互链聚合，图纸面33→34闭合，发布清单实物8→9件。
- verify 519/519 -> 531/531 exit=0（新增12项：种子待验证/公开页/
  API未登录拒/防枚举同一结果/别名验证/令牌单次/重发不发邮件/
  管理员闭合无令牌哈希/开通关死审计无令牌/管理员页/驾驶舱互链/
  API聚合）；app.py 335,744B sha256 `72cd922e…`；verify.py 137,315B
  sha256 `26e1b889…`；registration.py 8,160B sha256 `70127acb…`；
  verify-email.html 2,647B 本地实抓。
- 边界：本地待放行登记，未部署、未发邮件、未创建正式账号，
  sellable=0、charging=false、purchasable=false、price=null、
  真数0/118未翻。正式开通等邮件投递接线+正式鉴权+驾驶舱完成
  亲看+掌舵人放行。

## 注册登记持久层（2026-12-28）
- 不叠新面，补注册底座：`registration.py` 13,520B sha256
  `0eb465d6…` 新增可选 `MEMBER_ADMIN_REGISTRATION_PATH` 本地持久层。
  待验证/已验证待放行记录原子落盘（0600、fsync），只存 PBKDF2
  盐哈希与验证令牌哈希，永不存密码/令牌明文；重启恢复，邮箱验证
  消费与令牌轮换同步落盘，落盘失败回滚内存状态 fail-closed。
- 文件 schema 严格校验：版本、字段白名单、一邮箱一账号归一一致性、
  状态/档位/角色、哈希长度、验证时间闭合；损坏、未知字段、明文
  字段、与已有账号冲突全部具名拒绝并阻启动，不静默回退样本。
  不设路径保持内存样本，API 明示 `persistence_mode` 与 durable。
- verify 531/531 -> 537/537 exit=0（新增6项：落盘登记/哈希-only
  0600/重启恢复/验证消费跨重启/损坏关死/API模式）；app.py
  336,155B sha256 `4b3dae77…`；verify.py 139,638B sha256
  `f1ef56ae…`。
- 边界：本地可选持久层，未部署、未发邮件、未创建正式账号，
  sellable=0、charging=false、purchasable=false、price=null、
  真数0/118未翻。生产用户层存储、正式鉴权与部署仍等掌舵人放行。

## 驾驶舱骨架优先（2026-12-28）
- 掌舵人口径落施工：驾驶舱先开发骨架，骨架搞定后再按全息贾维斯
  模式设计和接入。新增 `cockpit_skeleton.py` 6,020B sha256
  `bc6f9c90…`，只持骨架契约不持皮肤资产：六区（顶栏/左栏大类/
  中心舞台/右栏图表/底部输入/覆盖层）、左栏六大类（浏览/收藏记忆/
  数据工具/扩展商店/团队账号/设置显示）、中心槽（中心大脑永不换/
  主题/星云/光流/控制/显示设置总入口）、右栏六格图表、底部自家
  大脑优先输入与矩阵社交 OFF_RESERVED 灰显。
- `/cockpit/skeleton` + `/api/cockpit/skeleton` 接入，驾驶舱页/API
  互链聚合；右栏六格按档解锁（免费2/高级6，未知档具名拒绝），
  全部34面归位到区域闭合、区域计数闭合、重复面具名暴露。
  设计预览 dry-run 不落面，设计接入 POST 关死403
  `holographic_design_attach_pending`；发布清单实物9→10件。
- verify 537/537 -> 547/547 exit=0（新增10项：未登录拒/骨架页/
  六区六类六格34面闭合/免费锁格/高级全开/未知档拒/设计预览/
  设计接入关死/驾驶舱互链/API聚合；发布清单断言9→10对齐）；
  app.py 341,361B sha256 `361edd0b…`；verify.py 142,236B
  sha256 `dbfe5fbe…`；cockpit-skeleton.html 3,390B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，骨架完成
  不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架导航状态机（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_router.py` 5,479B sha256
  `ba45c450…`，只持导航状态不持皮肤。34面显式归位左栏六大类
  （浏览7/收藏记忆5/数据工具8/扩展商店3/团队账号8/设置显示3），
  未归位、未知映射、重复面具名暴露，分类计数闭合34。
- `/cockpit/skeleton/nav` + `/api/cockpit/skeleton/nav` 接入：按大类或
  面深链解析当前面、面包屑、返回骨架、上一面/下一面；未知大类、
  未知面、面与大类不匹配具名拒绝。知识教学、通话、矩阵社交
  预留灰显不可激活，管理员同灰；中心大脑永不换。
- verify 547/547 -> 556/556 exit=0（新增9项：未登录拒/导航页/
  分类闭合/面面包屑前后/预留灰显/未知大类拒/未知面拒/不匹配拒/
  骨架页互链；发布清单实物10→11件断言对齐）；app.py 344,658B
  sha256 `112da013…`；verify.py 144,513B sha256 `7fd11705…`；
  cockpit-skeleton-nav.html 2,871B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，导航状态机
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架挂载契约（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_mounts.py` 7,081B sha256
  `e585f8b4…`，每面恰一挂载，区域/大类/页面/数据口/生命周期状态
  写死。34面数据口显式登记，未登记、未知登记、未归类、重复面
  具名暴露，挂载闭合34/34。皮肤以后只渲染挂载，不另发明数据口、
  状态或导航；中心大脑永不换，总线与会员地址永不暴露给皮肤。
- `/cockpit/skeleton/mounts` + `/api/cockpit/skeleton/mounts` 接入，
  骨架页与驾驶舱 API 互链聚合。状态闭集 loading/empty/error/
  tier_locked_grey/reserved_grey/ready_sample/ready_production；
  ready_production 生产闸齐前不可达，样本不冒充生产就绪。
  知识教学、通话、矩阵社交预留灰显不可激活，管理员同灰。
  挂载预览 dry-run 不落面，设计接入仍关死403。
- verify 556/556 -> 568/568 exit=0（新增12项：未登录拒/挂载页/
  闭合/状态计数/预留灰显/未知面拒/预览/生产不可达/预留不可激活/
  未知状态拒/骨架页互链/API聚合；发布清单实物11→12件断言对齐）；
  app.py 348,506B sha256 `466599b4…`；verify.py 147,900B
  sha256 `327b5801…`；cockpit-skeleton-mounts.html 7,746B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，挂载契约
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架生命周期状态机（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_lifecycle.py` 5,902B sha256
  `1505234a…`，挂载状态只能按具名事件合法迁移（fetch_start/
  fetch_empty/fetch_error/fetch_sample_ready/tier_locked/reserved/
  retry/refresh/upgrade），非法迁移具名拒绝、不静默无操作、不跳过
  loading。皮肤以后只渲染状态、只发事件，不另发明状态或事件；
  中心大脑永不换，总线与会员地址永不暴露给皮肤。
- `/cockpit/skeleton/lifecycle` + `/api/cockpit/skeleton/lifecycle`
  接入，骨架页与驾驶舱 API 互链聚合。34面生命周期闭合34/34，
  ready_sample31、reserved_grey3、ready_production0；
  production_ready 无入边、生产闸齐前不可达，样本不冒充生产就绪。
  知识教学、通话、矩阵社交预留灰显不可激活，管理员同灰。
  迁移预览 dry-run 不落面，设计接入仍关死403。
- verify 568/568 -> 580/580 exit=0（新增12项：未登录拒/生命周期页/
  闭合/预留终态/未知面拒/预览迁移/非法迁移拒/生产不可达/
  预留不可激活/未知事件拒/骨架页互链/API聚合；发布清单实物
  12→13件断言对齐）；app.py 352,446B sha256 `61922ce0…`；
  verify.py 151,412B sha256 `0ada1217…`；
  cockpit-skeleton-lifecycle.html 8,207B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，生命周期
  状态机完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架权限闸（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_permissions.py` 7,110B
  sha256 `dd303374…`，34面权限判定落骨架。判定在会员系统、总线
  只拉线核验 can_use、不双写；皮肤以后只渲染 access_state，不自己
  判权限。access_state 闭集 allowed/admin_required_grey/
  tier_locked_grey/reserved_grey，档位锁与预留灰显不混标；中心
  大脑永不换，总线与会员地址永不暴露给皮肤。
- `/cockpit/skeleton/permissions` +
  `/api/cockpit/skeleton/permissions` 接入，骨架页与驾驶舱 API
  互链聚合。普通用户允许12面、管理员/内部19面灰显、预留3面
  灰显，升到高级档也不打开内部面（只打开图表格）；管理员超集
  允许31面且无会员档位限制（免费档右栏六格全开），但知识教学、
  通话、矩阵社交预留3面管理员同灰不绕过。权限预览 dry-run
  不落面，未知角色/档位/面具名拒绝。
- verify 580/580 -> 593/593 exit=0（新增13项：未登录拒/权限页/
  用户闭合/管理员超集/升档不打开内部/内部灰预览/预留不绕过/
  用户面允许/未知角色拒/未知档拒/未知面拒/骨架页互链/API聚合；
  发布清单实物13->14件断言对齐）；app.py 357,520B sha256
  `337e130f…`；verify.py 155,843B sha256 `fdb7b484…`；
  cockpit-skeleton-permissions.html 8,477B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，权限闸
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架底部输入路由（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_input.py` 12,884B
  sha256 `51e2a57e…`，底部输入路由落骨架。自家大脑优先、默认
  私密、默认对象我的大脑；左下加号切换说话对象与附件，矩阵
  社交在输入按钮预留灰显、通话同灰，管理员同灰不绕过，麦克风
  未开启。皮肤以后只渲染底部栏、只转发原文，路由与权限由骨架
  判定，判定在会员系统、总线只核验 can_use；中心大脑永不换，
  总线与会员地址永不暴露给皮肤。
- `/cockpit/skeleton/input` + `/api/cockpit/skeleton/input` 接入，
  骨架页与驾驶舱 API 互链聚合。34面导航关键词路由闭合34/34，
  说话对象6件（自家大脑默认/日常群/开发群内部/第三方AI待核验/
  矩阵与通话预留灰显），意图闭集问大脑/导航面/搜索意义引擎。
  问答与搜索只登记待处理、executed=False、answer=None，不编
  答案；导航到预留面或普通用户导航内部面灰显不可激活且不给
  路径；矩阵发送关死403，空文本/未知对象/未知导航/语音附件
  具名拒绝；审计只记意图/对象/面，不记私密原文（verify实测）。
- verify 593/593 -> 609/609 exit=0（新增16项：未登录拒/输入页/
  路由闭合/问大脑待处理/导航线图/导航预留灰/导航内部灰/搜索
  待检索/矩阵发送关死/空文本拒/未知对象拒/麦克风拒/未知导航
  拒/审计藏原文/骨架页互链/API聚合；发布清单实物14->15件断言
  对齐）；app.py 363,228B sha256 `766f0896…`；verify.py
  161,777B sha256 `3c0eac90…`；cockpit-skeleton-input.html
  6,179B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，底部输入
  路由完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架皮肤接入契约（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_skin_contract.py` 6,892B
  sha256 `0f9a1462…`，以后贾维斯全息皮肤接入前先过契约。清单必须
  恰好覆盖六区、左栏六大类、中心槽、右栏六格、全部34面、生命周期
  状态与事件、权限状态、底部输入对象与预留灰显3面；缺项、自创、
  重复、未知键、换中心大脑、露总线、露会员地址全部具名拒绝。
  中心大脑永不换，知识教学、通话、矩阵社交预留灰显不可激活，
  管理员同灰；契约过关只证清单合骨架，不等于设计已接入或部署。
- `/cockpit/skeleton/skin-contract` +
  `/api/cockpit/skeleton/skin-contract` 接入，骨架页与驾驶舱 API
  互链聚合；样例清单校验闭合、违规0。预览只校验不接入，接入
  POST 仍关死403 `holographic_design_attach_pending`。
- verify 609/609 -> 621/621 exit=0（新增12项：未登录拒/契约页/
  闭合/合规预览不接入/缺区拒/自创面拒/换中心露总线开预留拒/
  未知键拒/坏JSON拒/接入关死/骨架页互链/API聚合；发布清单实物
  15->16件断言对齐）；app.py 366,516B sha256 `a396a606…`；
  verify.py 166,447B sha256 `588cac72…`；
  cockpit-skeleton-skin-contract.html 5,148B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，皮肤契约
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架事件信封（2026-12-28）
- 骨架下一件，不叠视觉面：新增 `skeleton_events.py` 11,985B sha256
  `6965e395…`，以后贾维斯全息皮肤只能发具名事件信封。必填事件编号、
  幂等键、序号、动作、面、角色、档位与载荷；九种动作
  navigate/refresh/retry/upgrade/input/preference/chart_slot/lock/unlock
  与各自载荷白名单写死，未知键、自创动作、坏幂等键、密钥载荷具名拒绝。
  判定在会员系统、总线只核验 can_use，皮肤不自己判权限；中心大脑
  永不换，总线与会员地址永不暴露给皮肤，审计不记私密原文与密钥。
- `/cockpit/skeleton/events` + `/api/cockpit/skeleton/events` 接入，
  骨架页与驾驶舱 API 互链聚合。事件闭合、34面、九动作；刷新预览
  算 SHA-256 幂等指纹并对生命周期 ready_sample->loading，导航预留面
  灰显无路径、刷新预留面403、普通用户导航内部面灰显、输入只待处理
  不编答案且原文不入响应/审计、图表第6格免费档锁灰。预览
  applied=False、executed=False，派发 POST 关死403
  `skeleton_event_dispatch_not_connected`。
- verify 621/621 -> 637/637 exit=0（新增16项：未登录拒/事件页/闭合/
  刷新指纹/导航预留灰/刷新预留关死/导航内部灰/输入藏原文/审计藏原文/
  密钥拒/自创未知坏幂等拒/图表格档锁/坏JSON拒/派发关死/骨架页互链/
  API聚合；发布清单实物16->17件断言对齐）；app.py 370,971B sha256
  `a4d9896a…`；verify.py 172,818B sha256 `4fde9e4c…`；
  cockpit-skeleton-events.html 3,163B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，事件信封完成
  不等于设计完成、事件已派发或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## AI脸对话融合主界面骨架（2026-12-28）
- 掌舵人创意融合：AI的脸跟人类对话，眼睛调用用户摄像头，融合到
  主界面AI对话中。新增 `skeleton_ai_face.py` 7,500B sha256
  `83dfbd9d…`：脸在中心舞台、中心大脑永不换，16种表情闭集，
  底部输入自家大脑优先默认私密。眼睛=用户摄像头，默认关闭，
  用户亲手同意才开，只本地预览，画面不离开设备、不达服务器、
  不录制、不存储、不做人脸识别/生物模板，麦克风不开、音频不请求。
  同意只限本会话、随时撤销，退出/锁屏/页面隐藏/会话过期即关；
  管理员不能替用户同意，开启时指示灯常显。判定在会员系统、
  总线只核验 can_use，总线与会员地址永不暴露，审计不记对话原文与画面。
- `/cockpit/skeleton/ai-face` + `/api/cockpit/skeleton/ai-face` 接入，
  骨架页与驾驶舱 API 互链聚合。页面同意勾选后按钮才可用，
  本地 JS 以 getUserMedia({video:true,audio:false}) 开本地预览，
  无 fetch/XHR 上传，页面隐藏自动停轨；该页单独放行
  camera=(self)，其余页面仍 camera=()，麦克风全站关。
  预览状态机：无同意开眼403、同意预览、本地开启、上传范围拒、
  代同意拒、撤销关闭、表情、对话待处理不编答案；画面上传/
  人脸识别 POST 关死403 `camera_frames_never_leave_device`。
- verify 637/637 -> 654/654 exit=0（新增17项：未登录拒/同意页/
  本地JS无上传/闭合/无同意关死/同意预览/本地开启/上传范围拒/
  代同意拒/撤销/表情/未知表情拒/对话藏原文/审计藏原文/上传关死/
  骨架页互链/API聚合；发布清单实物17->18件断言对齐）；
  app.py 379,219B sha256 `c788e7b7…`；verify.py 177,722B sha256
  `684ea8de…`；cockpit-skeleton-ai-face.html 4,386B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入、对话引擎
  未接线，sellable=0、charging=false、purchasable=false、price=null，
  真数0/118未翻。设计接入等骨架验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 文字/AI脸切换按钮骨架（2026-12-28）
- 掌舵人定：用户除文字对话外可切换AI脸部动态对话，一个切换按钮。
  新增 `skeleton_chat_mode.py` 6,967B sha256 `9b496cc2…`：默认文字对话，
  一按钮切AI脸动态对话、再点切回文字，用户自己选，管理员不能替用户
  切换或同意。切换到AI脸不等于同意摄像头：眼睛=用户摄像头默认关闭，
  须另行亲手同意并开启才本地预览，画面不上传、不录制、不存储、
  不做人脸识别，麦克风不开，指示灯常显。切回文字立即关眼睛并撤销
  同意；同意只限本会话。中心大脑永不换，判定在会员系统、总线只核验
  can_use，总线与会员地址永不暴露，审计不记对话原文与画面。
- `/cockpit/skeleton/chat-mode` + `/api/cockpit/skeleton/chat-mode`
  接入，骨架页与驾驶舱 API 互链聚合。页面真切换按钮
  （aria-pressed）本地切换文字/AI脸两面板，AI脸面板同意勾选后才可
  开眼睛，本地 JS getUserMedia({video:true,audio:false}) 无上传，
  切回文字/页面隐藏自动停轨；该页单独放行 camera=(self)，
  麦克风全站关。预览状态机：切脸无同意眼睛关、切脸带同意仍关到
  用户开启、切回文字关眼撤同意、未知模式/上传范围具名拒绝、
  代切换403。
- verify 654/654 -> 667/667 exit=0（新增13项：未登录拒/切换页/
  本地JS无上传/闭合/切脸眼睛关/带同意仍关/切回关眼/未知目标拒/
  未知当前拒/上传范围拒/代切换拒/骨架页互链/API聚合；
  发布清单实物18->19件断言对齐）；app.py 387,893B sha256
  `f61e296e…`；verify.py 181,972B sha256 `f7f51243…`；
  cockpit-skeleton-chat-mode.html 4,201B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入、对话引擎
  未接线，sellable=0、charging=false、purchasable=false、price=null，
  真数0/118未翻。设计接入等骨架验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 驾驶舱图纸更新：AI脸切换 + 摄像头（2026-12-28）
- 掌舵人令更新图纸：主界面对话一个切换按钮在文字对话（默认）与
  AI脸动态对话之间切换；AI脸模式另加调用摄像头功能，眼睛=用户
  摄像头。切换不等于同意、永不开眼；开眼须用户亲手同意、只限
  本会话、切回文字即关并撤销同意，画面只本地预览不上传不录制
  不识别，麦克风不开，管理员不能代同意/代切换，指示灯常显。
- 图纸正本 `COCKPIT-BLUEPRINT.md` 落盘：骨架优先、全息贾维斯
  皮肤后接入，骨架持状态/导航/权限、皮肤只渲染发事件，总线与
  会员地址永不暴露；机器人底座不在图纸，万物接口只建大脑接口。
- 实物：`skeleton_chat_mode.py` 6,967B sha256 `9b496cc2…`、
  `skeleton_ai_face.py` 7,500B sha256 `83dfbd9d…`；
  `/cockpit/skeleton/chat-mode` + API 接入，verify 654/654 ->
  667/667 exit=0（主席亲跑）。
- 边界：本地骨架样本，未部署、全息设计未接入、对话引擎未接线，
  sellable=0、charging=false、purchasable=false、price=null，
  真数0/118未翻。设计接入等骨架验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架响应式布局契约（2026-12-28）
- 新增 `skeleton_responsive.py` 7,252B sha256 `072ff328…`：三档断点
  连续无缝（手机240-640单栏/平板641-1024两栏/桌面1025-5120三栏），
  六区每档全在且计数闭合。中心大脑每档可见永不换，底部输入常驻，
  文字/AI脸切换按钮每档可见，摄像头指示灯永不被布局隐藏，
  预留灰显每档同灰，无横向溢出，触控目标手机/平板≥44px。
  皮肤以后只按这套断点渲染，不另发明断点；判定在会员系统、
  总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/responsive` + `/api/cockpit/skeleton/responsive`
  接入，骨架页与驾驶舱 API 互链聚合。预览按视口宽/方向/对话模式
  解析布局不执行，布局永不开摄像头（AI脸模式只预留指示灯位、
  camera_state恒closed、切换不等于同意）；坏宽/未知方向/未知模式
  具名拒绝，接入 POST 关死403 `holographic_design_attach_pending`。
- verify 667/667 -> 680/680 exit=0（新增13项：未登录拒/断点页/
  闭合/手机AI脸/平板/桌面/641边界/坏宽拒/未知方向拒/未知模式拒/
  接入关死/骨架页互链/API聚合；发布清单实物19->20件断言对齐）；
  app.py 392,581B sha256 `8458d808…`；verify.py 185,855B sha256
  `d3485b37…`；cockpit-skeleton-responsive.html 3,026B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，响应式契约
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架无障碍契约（2026-12-28）
- 新增 `skeleton_accessibility.py` 7,612B sha256 `a5ee814f…`：六区
  地标（banner/navigation/main/complementary/form/dialog）、闭合
  焦点顺序10件（跳过链接居首、同意在开眼前、底部输入在其后），
  键盘全操作、焦点永远可见、覆盖层 Esc 关闭并回焦、无键盘陷阱。
  读屏名称与礼貌/紧急播报区写死；颜色永不单独编码、八维判定色
  必带文字；摄像头指示灯有文字有光并播报；文字/AI脸切换按钮
  aria-pressed；预留灰显 aria-disabled 不可激活、管理员同灰；
  对比度正文≥4.5、高对比7.0，减动效停星点旋转与动画，
  200%缩放重排、触控≥44px、媒体字幕与文字稿。皮肤以后只按
  这套渲染，不另发明焦点顺序；判定在会员系统、总线只核验
  can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/accessibility` + `/api/cockpit/skeleton/accessibility`
  接入，骨架页与驾驶舱 API 互链聚合。预览按输入方式/动效/对比度/
  对话模式解析设置不执行，设置永不开摄像头（AI脸模式只预留
  指示灯位、camera_state恒closed、切换不等于同意）；未知输入/
  动效/对比度/模式具名拒绝，接入 POST 关死403
  `holographic_design_attach_pending`。
- verify 680/680 -> 692/692 exit=0（新增12项：未登录拒/契约页/
  闭合/减动效高对比AI脸/键盘完整动效/四类未知具名拒绝/接入关死/
  骨架页互链/API聚合；发布清单实物20->21件断言对齐）；
  app.py 397,753B sha256 `1eef383b…`；verify.py 189,489B sha256
  `113462d2…`；cockpit-skeleton-accessibility.html 3,553B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，无障碍契约
  完成不等于设计完成或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架多语言契约（2026-12-28）
- 新增 `skeleton_i18n.py` 7,089B sha256 `e062ee22…`：发达国家
  语言集加中文共12种闭集、默认英文、通用设置一个按钮切换，
  与设置面语言表同集；扩语言须主席落字加登记，不许皮肤私加。
  骨架文案键14件闭集，文案目录未译完具名不冒充完整；缺译
  具名回退英文不静默、回退带语言标签、机器翻译具名标注。
  证据原文与语言标签永保留、翻译永不冒充原文，查询原词与
  译词并行（全语言翻译网关）、回答用用户语言，权重按权威
  语言与使用人数、低权重语言保留入口。预留灰显各语言同灰，
  摄像头指示灯带译文文字，html lang 与日期数字货币格式随
  语言。判定在会员系统、总线只核验 can_use，总线与会员
  地址永不暴露。
- `/cockpit/skeleton/i18n` + `/api/cockpit/skeleton/i18n`
  接入，骨架页与驾驶舱 API 互链聚合。预览按界面语言/证据
  语言/对话模式解析不执行，设置永不开摄像头（AI脸模式只
  预留指示灯位、camera_state恒closed、切换不等于同意）；
  未知界面语言/证据语言/模式具名拒绝，接入 POST 关死403
  `holographic_design_attach_pending`。
- verify 692/692 -> 703/703 exit=0（新增11项：未登录拒/契约页/
  闭合/中文答日文证据AI脸/默认英文/三类未知具名拒绝/接入关死/
  骨架页互链/API聚合；发布清单实物21->22件断言对齐）；
  app.py 402,316B sha256 `0f8e53b6…`；verify.py 192,499B sha256
  `2275462c…`；cockpit-skeleton-i18n.html 4,187B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，多语言
  契约完成不等于文案已译完或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架状态恢复契约（2026-12-28）
- 新增 `skeleton_restore.py` 7,633B sha256 `17b60e59…`：刷新只
  恢复白名单7字段（版本/大类/当前面/对话模式/语言/图表格/锁屏），
  永不恢复12件（摄像头同意/开眼/麦克风/会话/密码/钥匙/私密原文/
  画面/角色档位授权/预留激活）。切换不等于同意，恢复永不开摄像头；
  角色与档位每次恢复由会员系统重新判定，快照不授予权限，总线只
  核验 can_use。预留面恢复仍灰显管理员同灰，普通用户内部面灰显
  无路径，锁屏恢复仍锁屏；过期版本/未知大类面/面类不匹配具名
  回退骨架首页，不静默。皮肤以后只按这套渲染，总线与会员地址
  永不暴露。
- `/cockpit/skeleton/restore` + `/api/cockpit/skeleton/restore`
  接入，骨架页与驾驶舱 API 互链聚合。预览按快照/角色/档位解析
  不执行；未知语言具名拒绝，接入 POST 关死403
  `holographic_design_attach_pending`。
- verify 703/703 -> 716/716 exit=0（新增13项：未登录拒/契约页/
  闭合/AI脸恢复摄像头关/预留灰显/内部面灰显/锁屏仍锁/过期回退/
  面类不匹配/未知语言拒/接入关死/骨架页互链/API聚合；
  发布清单实物22->23件断言对齐）；app.py 408,454B sha256
  `db437510…`；verify.py 196,059B sha256 `755ce95f…`；
  cockpit-skeleton-restore.html 6,040B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，恢复契约
  完成不等于生产会话存储已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架故障隔离契约（2026-12-28）
- 新增 `skeleton_fault.py` 7,218B sha256 `bfc6878d…`：单面、数据源、
  皮肤资产、摄像头、事件或权限核验任一故障只隔离故障处，其余33面、
  导航与底部输入照常，中心大脑永不换。故障具名不隐藏，旧数据不
  冒充新鲜；摄像头故障立即关眼、撤销本会话同意并回文字对话，麦克风
  不开；权限核验失效不授予任何权限；事件重试幂等不重复落面；
  皮肤资产故障回 plain 骨架；预留面故障时仍灰显、管理员同灰。
  判定在会员系统、总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/fault` + `/api/cockpit/skeleton/fault`
  接入，骨架页与驾驶舱 API 互链聚合。预览按面/故障种类/角色/档位/
  对话模式解析隔离计划不执行；未知面/故障种类具名拒绝，接入 POST
  关死403 `holographic_design_attach_pending`。
- verify 716/716 -> 730/730 exit=0（新增14项：未登录拒/契约页/
  闭合/单面隔离/摄像头关眼撤同意/权限核验不放行/预留灰显/旧数据
  不冒充/事件幂等/两类未知具名拒绝/接入关死/骨架页互链/API聚合；
  发布清单实物23->24件断言对齐）；app.py 413,746B sha256
  `0f5695a9…`；verify.py 199,847B sha256 `c373f5fd…`；
  cockpit-skeleton-fault.html 5,681B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，故障隔离契约
  完成不等于生产故障遥测已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架离线降级契约（2026-12-28）
- 新增 `skeleton_offline.py` 7,390B sha256 `4bb2c396…`：连接三态
  （online/degraded/offline）与缓存三类（headline_cache/no_cache/
  expired_cache）闭集。断网具名离线、永不冒充在线或实时；缓存只显
  带年龄的旧 headline，过期缓存具名空、不冒充新鲜；会员判定永不
  离线编造，未核验不放行付费深选；私密对话原文永不排队、永不
  事后上传，非私密事件重连重试幂等；离线立即关摄像头并撤销本
  会话同意、回文字对话，麦克风不开，切换不等于同意；导航与底部
  输入本地照常，中心大脑永不换，预留面离线仍灰显、管理员同灰。
  判定在会员系统、总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/offline` + `/api/cockpit/skeleton/offline`
  接入，骨架页与驾驶舱 API 互链聚合。预览按面/连接/缓存/角色/档位/
  对话模式解析降级计划不执行；未知面/连接/缓存具名拒绝，接入 POST
  关死403 `holographic_design_attach_pending`。
- verify 730/730 -> 743/743 exit=0（新增13项：未登录拒/契约页/
  闭合/离线旧headline不深选关摄像头/过期缓存具名空/降级先核验/
  预留灰显/三类未知具名拒绝/接入关死/骨架页互链/API聚合；
  发布清单实物24->25件断言对齐）；app.py 419,460B sha256
  `88a86999…`；verify.py 203,481B sha256 `071278ef…`；
  cockpit-skeleton-offline.html 5,595B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，离线降级契约
  完成不等于生产离线缓存已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架顶栏契约（2026-12-28）
- 新增 `skeleton_topbar.py` 6,550B sha256 `bf7e02ce…`：顶栏八槽
  （Nexus Prime中心/我的大脑/时钟/天气/连接/语言/锁屏/文字-AI脸
  切换）闭合，中心大脑永不换。时钟时区八闭集具名、永不静默猜；
  天气三态（unavailable/stale/fresh_verified），无核实来源与观测
  时间具名空、天气值恒 None 不编造，旧天气标年龄永不冒充新鲜；
  骨架永不请求精确位置（device_precise 具名拒绝），城市只能用户
  自设；摄像头指示灯永不隐藏，切换不等于摄像头同意，麦克风不开；
  连接状态具名不冒充实时，预留面仍灰显、管理员同灰。判定在会员
  系统、总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/topbar` + `/api/cockpit/skeleton/topbar`
  接入，骨架页与驾驶舱 API 互链聚合。预览按时区/天气/位置/角色/
  档位/对话模式解析顶栏计划不执行；未知时区/天气具名拒绝，接入
  POST 关死403 `holographic_design_attach_pending`。
- verify 743/743 -> 755/755 exit=0（新增12项：未登录拒/契约页/
  闭合/天气具名空关摄像头/旧天气标旧/新鲜待核实源/精确位置拒/
  两类未知具名拒绝/接入关死/骨架页互链/API聚合；
  发布清单实物25->26件断言对齐）；app.py 425,137B sha256
  `906769c9…`；verify.py 206,711B sha256 `dc7135c7…`；
  cockpit-skeleton-topbar.html 4,480B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，顶栏契约
  完成不等于生产天气源已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架左栏契约（2026-12-28）
- 新增 `skeleton_left_rail.py` 7,262B sha256 `c198d10a…`：左栏六大类
  （浏览/收藏记忆/数据工具/扩展商店/团队账号/设置显示）闭合、
  34面全归位无第七类。徽标数字无核实来源具名空（None）、永不
  编造未读数；预留面灰显、管理员同灰，内部面普通用户灰显、
  管理员超集同路；折叠左栏永不藏文字/AI脸切换按钮与摄像头
  指示灯，切换不等于摄像头同意，麦克风不开，中心大脑永不换。
  判定在会员系统、总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/left-rail` + `/api/cockpit/skeleton/left-rail`
  接入，骨架页与驾驶舱 API 互链聚合。预览按大类/展开折叠/徽标/
  角色/档位/对话模式解析左栏计划不执行；未知大类/左栏状态/徽标
  具名拒绝，接入 POST 关死403 `holographic_design_attach_pending`。
- verify 755/755 -> 768/768 exit=0（新增13项：未登录拒/契约页/
  闭合/折叠保切换关摄像头预留灰显/内部面用户灰显/管理员超集/
  徽标待核实源/三类未知具名拒绝/接入关死/骨架页互链/API聚合；
  发布清单实物26->27件断言对齐）；app.py 430,757B sha256
  `7991c8c6…`；verify.py 210,204B sha256 `723d2cf0…`；
  cockpit-skeleton-left-rail.html 4,168B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，左栏契约
  完成不等于生产徽标计数源已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架右栏图表格契约（2026-12-28）
- 新增 `skeleton_right_rail.py` 10,343B sha256 `919f8cce…`：右栏
  六格图表两列三行闭合、无第七格，中心大脑永不换。档位锁判定在
  会员系统、总线只核验 can_use、不双写：免费2格、入门3格、中级
  5格、高级6格，管理员超集同路六格全开，锁格灰显不可激活且不给
  自选图。母体基础与用户自添加两类线图同等自选十二图，每格数据
  形状与推荐写死（graph→network、flow→sankey、time_series→line、
  calendar→calendar_heatmap、funnel_stages→funnel、ohlc→candlestick），
  自选不改推荐。来源、新鲜度、八维判定色加文字每格必带；无核实
  来源与观测时间数值具名空（None）、永不编造，stale/sample 标旧
  标样本永不新鲜，fresh_verified 只待核实源与观测时间。用户钥匙
  存用户层不进总线、骨架不存钥匙，只查看分析不碰交易托管；切换
  不等于摄像头同意，麦克风不开，总线与会员地址永不暴露。
- `/cockpit/skeleton/right-rail` + `/api/cockpit/skeleton/right-rail`
  接入，骨架页与驾驶舱 API 互链聚合。预览按格/线图类/自选图/
  新鲜度/角色/档位/对话模式解析右栏计划不执行；未知格/图/新鲜度
  具名拒绝，接入 POST 关死403 `holographic_design_attach_pending`。
- verify 768/768 -> 784/784 exit=0（新增16项：未登录拒/契约页/
  闭合/免费格形状推荐关摄像头/锁格灰显无自选/高级用户自添加自选/
  管理员超集/旧数据标旧/样本标样本/新鲜待核实源/三类未知具名拒绝/
  接入关死/骨架页互链/API聚合；发布清单实物27->28件断言对齐）；
  app.py 437,208B sha256 `8fadbf8c…`；verify.py 215,008B sha256
  `9582dfca…`；cockpit-skeleton-right-rail.html 5,415B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，右栏契约
  完成不等于生产图表源已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架中心舞台契约（2026-12-28）
- 新增 `skeleton_centre_stage.py` 10,251B sha256 `b9813d0d…`：中心
  舞台六槽（中心大脑/主题/星云/光流/控制/显示设置总入口）闭合、
  无第七槽，中心大脑永不换（皮肤/模式/档位都换不掉），皮肤只换
  玻璃、星云、光流与控制手感。星云的星是用户的知识星点、不是
  装饰环；无核实知识图谱来源星数具名空（None）、永不编造，样本
  星标样本不冒充生产图谱，verified_graph 只待核实源与回读。主题
  皮肤四件闭集，玻璃/光强/旋转/星点四控制 0-100 用户可调，减
  动效停旋转与动画，静态皮肤不旋转；显示设置一个总入口管舞台
  显示。主界面一个切换按钮文字（默认）⇄AI脸动态对话；切换不等
  于摄像头同意，眼睛默认关闭、用户亲手同意并开启才本地预览，
  画面不上传/不录制/不识别，麦克风不开，指示灯永不隐藏，管理员
  不能替用户切换或同意、预留面同灰。判定在会员系统、总线只核验
  can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/centre-stage` + `/api/cockpit/skeleton/centre-stage`
  接入，骨架页与驾驶舱 API 互链聚合。预览按槽/主题/对话模式/动效/
  知识星来源/角色/档位解析中心舞台计划不执行；未知槽/皮肤/星来源
  具名拒绝，接入 POST 关死403 `holographic_design_attach_pending`。
- verify 784/784 -> 800/800 exit=0（新增16项：未登录拒/契约页/
  闭合/文字默认不变关摄像头/AI脸切换不等于同意/管理员不能代切换
  代同意/样本星标样本/核实图谱待回读/减动效停旋转/静态皮肤不
  旋转/三类未知具名拒绝/接入关死/骨架页互链/API聚合；
  发布清单实物28->29件断言对齐）；app.py 443,964B sha256
  `1c942fff…`；verify.py 220,276B sha256 `8c65343b…`；
  cockpit-skeleton-centre-stage.html 5,511B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，中心舞台
  契约完成不等于生产知识图谱已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架覆盖层契约（2026-12-28）
- 新增 `skeleton_overlay.py` 11,815B sha256 `5c809760…`：覆盖层
  五件闭集（锁屏/不可逆确认/确认对话框/预留灰显通知/详情抽屉）、
  无第六件，中心大脑永不换，一次至多一个模态覆盖层、锁屏优先
  一切。锁屏永不被 Esc/点背景/取消关掉，只能重新鉴权离开，锁屏
  关摄像头并撤销本会话同意。Esc 永远取消或关闭、永不是确认，
  关闭回焦触发件；确认与不可逆确认默认焦点取消，不可逆动作须
  打字确认加第二步明确确认、点背景关不掉，详情抽屉 Esc/背景/
  关闭回焦。知识教学/通话/矩阵社交预留面覆盖层后仍灰显不可
  激活、管理员同灰。摄像头指示灯层在所有覆盖层之上、永不被
  覆盖永不隐藏；切换不等于摄像头同意，麦克风不开，判定在会员
  系统、总线只核验 can_use，总线与会员地址永不暴露。
- `/cockpit/skeleton/overlay` + `/api/cockpit/skeleton/overlay`
  接入，骨架页与驾驶舱 API 互链聚合。预览按覆盖层/关闭方式/
  目标面/打字确认/角色/档位/对话模式解析覆盖层计划不执行；
  未知覆盖层/关闭方式/目标面具名拒绝，接入 POST 关死403
  `holographic_design_attach_pending`。
- verify 800/800 -> 817/817 exit=0（新增17项：未登录拒/契约页/
  闭合/确认Esc取消回焦/锁屏Esc拒/锁屏解锁重鉴权关摄像头/
  不可逆须打字/打字后仍第二步/不可逆背景拒/抽屉Esc回焦/
  预留灰显管理员同灰/三类未知具名拒绝/接入关死/骨架页互链/
  API聚合；发布清单实物29->30件断言对齐）；app.py 450,251B
  sha256 `084e926b…`；verify.py 225,383B sha256 `21eda7d9…`；
  cockpit-skeleton-overlay.html 6,607B 本地实抓。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入，覆盖层契约
  完成不等于生产鉴权/执行已接或上线，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。设计接入等骨架
  验收+掌舵人亲看，部署等生产闸齐+掌舵人放行。

## 骨架验收包（2026-12-28，供掌舵人亲看）
- 不叠新契约：对照 COCKPIT-BLUEPRINT 逐项核六区（顶栏/左栏/
  中心舞台/右栏/底部输入/覆盖层）+34面归位（浏览7/收藏记忆5/
  数据工具8/扩展商店3/团队账号8/设置显示3，闭合34，未归位0/
  未知映射0/重复0；user12/admin2/internal17/reserved3）+
  文字/AI脸一键切换与摄像头同意分离 + 权限/挂载生命周期/事件
  信封皮肤契约/响应式/无障碍/多语言/恢复/故障/离线，列已齐/
  缺口/生产六闸0/6，本地启动与亲看顺序写清。
- 验收包 `SKELETON-ACCEPTANCE.md` 13,072B sha256 `24c86bed…`。
- 亲跑 verify 全量 817/817 exit=0；本地实起 PORT=8876：
  /health 200、/login 200、未登录骨架页与切换页 302 跳登录。
  app.py 450,251B sha256 `084e926b…`；verify.py 225,383B
  sha256 `21eda7d9…`；COCKPIT-BLUEPRINT.md 11,395B
  sha256 `2557c917…`。
- 边界：本地骨架样本，未部署、贾维斯全息设计未接入、对话引擎
  未接线，验收包完成不等于骨架已验收（亲看未发生）、不等于
  设计完成或上线，sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。设计接入等掌舵人亲看判定，
  部署等生产六闸齐+掌舵人放行。

## 2026-12-28 正式鉴权适配器（生产闸准备，三选一选正式鉴权）
- 判定：亲看包已齐、生产回读适配器已在，唯登录仍演示密码无盐
  sha256，正式鉴权是可本地推进的真缺口，故选此件不叠契约。
- 新增 `formal_auth.py` 6,155B sha256 `992eff61…`：默认 local_demo
  样本照旧；production 模式演示关死，须环境注入非 example 管理员
  邮箱 + PBKDF2 盐哈希（迭代>=600000、盐>=16B、哈希32B），
  缺失/演示邮箱/弱密码/低迭代/坏格式/未知模式具名拒绝、绝不回退
  演示，未知邮箱等成本 PBKDF2 抹计时差，会话 cookie 加 Secure，
  状态面无秘密。app.py 登录/登录页/cookie/放行闸面已接线，
  发布清单实物30→31件，放行 API 带 formal_auth 状态、闸恒未过。
- 亲跑 verify 全量 831/831 exit=0（817→831，新增14项）。
  生产模式本地实起：登录页200无演示密码、演示账号401、
  正式账号302且 cookie 带 Secure。app.py 450,544B
  sha256 `fb81d22a…`；verify.py 228,960B sha256 `933cd15f…`。
- 边界：本地样本未部署，配置齐不等于正式鉴权闸已过（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。正式铸造管理员凭证、部署与回读
  等掌舵人放行，凭证值永不入仓/入聊。

## 2026-12-28 发布前预检聚合器（生产闸准备，不叠契约面）
- 判定：正式鉴权与生产回读适配器已在、持久层三路已在，但放行前
  无一处把四路配置一次核清，掌舵人放行时要逐项问，故选此件。
- 新增 `release_preflight.py` 3,930B sha256 `7e3cb74f…`：聚合正式
  鉴权（production模式+配置）、生产回读（放行标记/https地址/令牌
  在不在）、持久层三路径（state/audit/registration 在不在、父目录
  可写、文件0600）、实物清单完整性；缺什么具名报什么，只报变量名
  永不回显值。CLI `python3 release_preflight.py [--json]`，有卡点
  退出码2。app.py 放行面/API 已接线 `preflight`，发布清单实物
  31→32件；配置齐只叫 config_ready，六闸恒0/6、deploy_allowed
  恒False。
- 亲跑 verify 全量 838/838 exit=0（831→838，新增7项：默认卡点
  具名/闸关死/全配置齐闸仍0/无秘密回显/宽松权限具名/清单缺件
  具名/API接线）。本地实起 PORT=8877：health200、登录302、
  放行页200 5,953B 带预检卡点。app.py 450,897B sha256
  `d6e47d98…`；verify.py 231,634B sha256 `0fe37408…`。
- 边界：本地样本未部署，预检 config_ready 不等于六闸已过（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。正式凭证铸造、部署、生产回读、
  法律复核与首次收费等掌舵人放行，凭证值永不入仓/入聊。

## 2026-12-28 持久层备份/恢复演练（生产闸准备，不叠契约面）
- 判定：正式鉴权、生产回读、发布预检已在，备份四证0/4且三路
  持久文件无备份校验，本地可推进，故选此件。
- 新增 `persistence_backup.py` 9,077B sha256 `56297fad…`：三路
  持久文件（state/audit/registration）环境路径齐、存在、0600、
  非符号链接才备份，缺一具名拒绝不回退样本；备份目录0700、
  文件0600、临时目录校验后原子改名；manifest 只记逻辑名/字节/
  sha256，永不记源路径与值；audit 过哈希链、state/registration
  须 JSON 对象；篡改哈希、宽松权限、目标已存在具名拒绝。
  CLI `backup|verify|preview DEST`，只做恢复预览 applied=False，
  真恢复覆盖等掌舵人放行。app.py 放行面/API 接线
  `persistence_backup`，发布清单实物32→33件。
- 亲跑 verify 全量 848/848 exit=0（838→848，新增10项）。
  本地实起 PORT=8878：health200、登录302、放行页200 6,229B
  带备份演练行；CLI verify 不存在目标具名拒绝退出码2。
  app.py 451,197B sha256 `361b8049…`；verify.py 235,198B
  sha256 `d4cf9041…`。
- 边界：本地样本未部署，备份演练不等于备份四证已过（生产六闸
  仍0/6、备份0/4未翻），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。生产备份落点、
  恢复执行、部署与回读等掌舵人放行。

## 2026-12-28 发布包/回滚演练（生产闸准备，不叠契约面）
- 判定：正式鉴权、生产回读、发布预检、持久层备份已在，但实物
  清单只有哈希、无可复现发布包与回滚校验，本地可推进，故选此件。
- 新增 `release_bundle.py` 10,211B sha256 `5135d4fe…`：只收顶层
  .py/.md 白名单（现38件），样本 html/__pycache__/环境与秘密文件
  不入包、秘密文件混入具名拒绝；确定性 tar.gz（排序、mtime/uid/
  gid归零、文件0600），同内容两包同 sha256 实证；包内 manifest
  只记逻辑名/字节/sha256，六闸0/6、deploy_allowed恒False；
  verify 校验成员闭合与哈希，路径穿越/链接/多件少件/篡改具名
  拒绝；rollback 只预览 applied=False，真回滚等掌舵人放行。
  CLI `build|verify|preview DEST.tar.gz`。app.py 放行面/API 接线
  `release_bundle`，发布清单实物33→34件。
- 亲跑 verify 全量 858/858 exit=0（848→858，新增10项）。
  本地实起 PORT=8879：health200、登录302、放行页200 6,454B
  带发布包演练行；CLI verify 不存在包具名拒绝退出码2。
  app.py 451,555B sha256 `ea3b65c2…`；verify.py 239,110B
  sha256 `8fd68f26…`。
- 边界：本地样本未部署，发布包齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、真回滚、生产回读等掌舵人放行。

## 2026-12-28 部署冒烟演练（生产闸准备，不叠契约面）
- 判定：正式鉴权、发布预检、持久层备份、发布包已在，但放行前
  无一处把服务真起来实测健康/鉴权闸/安全头/收费关死，部署后
  才发现起不来或闸漏开就晚了，本地可推进，故选此件。
- 新增 `release_smoke.py` 5,447B sha256 `afb568da…`：回环临时
  端口实起服务，10项实测（health闸关死、安全头、未登录重定向/
  API401、登录页本地样本、错密码401、未知路由404、方法405、
  checkout未登录401、放行API未登录401）；结果只记检查名与状态码，
  不记响应体/账号/密码/会话。CLI `python3 release_smoke.py
  [--json]`，有失败退出码2。app.py 放行面/API 接线
  `release_smoke`（status 只报定义不触发实起，防递归），发布清单
  实物34→35件；冒烟全过不等于已部署，六闸恒0/6、
  deploy_allowed恒False。
- 亲跑 verify 全量 864/864 exit=0（858→864，新增6项：冒烟全过
  回环/闸关死非部署/无秘密响应体/status只定义/CLI json退出0/
  API接线清单35）。本地实起 PORT=8880：health200、登录302、
  放行页200 6,695B 带冒烟演练行。app.py 451,927B sha256
  `6923a9fa…`；verify.py 240,922B sha256 `dac21afd…`。
- 边界：本地样本未部署，冒烟全过不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 2026-12-28 启动配置闸（生产闸准备，不叠契约面）
- 判定：正式鉴权、发布预检、持久层备份、发布包、部署冒烟已在，
  但启动面 PORT 坏值直接 traceback、绑定地址写死无具名拒绝，
  误暴露无防线，本地可推进，故选此件。
- 新增 `runtime_guard.py` 2,789B sha256 `a66affdf…`：默认只绑
  回环 127.0.0.1:8765，HOST 非回环（0.0.0.0 等）具名拒绝
  non_loopback_bind_forbidden，PORT 非 1-65535 整数具名拒绝
  invalid_port，坏配置退出码2不抛栈；SIGINT/SIGTERM 优雅停机。
  app.py 启动/放行面/API 已接线 `runtime_guard`，发布清单实物
  35→36件；配置齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 870/870 exit=0（864→870，新增6项：默认回环/
  非回环具名/坏端口具名/闸关死/CLI退出2/API接线清单36）。
  本地实起 PORT=8881：health200、SIGTERM 优雅退出0；
  HOST=0.0.0.0 与 PORT=xyz 均具名拒绝退出2。app.py 452,727B
  sha256 `0f624cc1…`；verify.py 242,771B sha256 `46a62b09…`。
- 边界：本地样本未部署，启动闸齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。对外绑定、部署、生产回读、法律
  复核与首次收费等掌舵人放行。

## 2026-12-28 真实客户端IP判定闸（生产闸准备，不叠契约面）
- 判定：正式鉴权、发布预检、备份、发布包、冒烟、启动闸已在，
  但限流来源直接用 TCP 对端：生产经反向代理后全员挤同一限流
  桶误伤，无条件信转发头又可自填绕过限流，本地可推进，故选此件。
- 新增 `client_ip.py` 3,989B sha256 `dbc9cbc9…`：默认不信任何
  转发头只认对端；仅对端落在环境 `MEMBER_ADMIN_TRUSTED_PROXIES`
  （IP/CIDR 名单）内，才从 X-Forwarded-For 链右端向左跳过可信
  代理取第一个不可信地址；坏配置具名拒绝不回显值、启动退出2，
  坏转发链回退对端 fail-closed。app.py 登录/注册/找回/验证限流
  来源与放行面/API 已接线 `client_ip`，发布清单实物36→37件；
  判定齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 878/878 exit=0（870→878，新增8项：默认忽略
  伪造转发头/可信代理解析/不可信对端忽略/坏链回退/坏配置具名
  不回显/闸关死/CLI退出2/API接线清单37）。本地实起 PORT=8882：
  health200、login200；坏可信代理环境启动具名拒绝退出2。
  app.py 453,460B sha256 `b5c692aa…`；verify.py 244,957B
  sha256 `659b8ba3…`。
- 边界：本地样本未部署，判定齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产代理名单配置、部署、生产
  回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 连接守护闸（生产闸准备，不叠契约面）
- 判定：启动闸、客户端IP判定已在，但连接面无 socket 超时、无
  并发上限，慢客户端可长期占线程、无界连接冲爆线程数，本地
  可推进，故选此件。
- 新增 `connection_guard.py` 4,170B sha256 `f49334c2…`：默认每
  连接 10 秒超时、最多 64 条并发，超限新连接立即 503 关死不
  占线程；环境 `MEMBER_ADMIN_SOCKET_TIMEOUT_SECONDS`（1-60）、
  `MEMBER_ADMIN_MAX_CONNECTIONS`（1-512）有界可调，坏配置具名
  拒绝不回显、启动退出2。app.py 服务器/Handler 超时/放行面/API
  已接线 `connection_guard`，发布清单实物37→38件；守护齐不等于
  已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 885/885 exit=0（878→885，新增7项：默认有界/
  坏超时具名不回显/坏上限具名/闸关死/CLI退出2/超限503关死/
  API接线清单38）。本地实起 PORT=8883：health200、login200、
  SIGTERM 优雅退出0；坏上限环境启动具名拒绝退出2。app.py
  454,184B sha256 `94b1cb18…`；verify.py 247,967B sha256
  `ba97aa99…`。
- 边界：本地样本未部署，守护齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产界值配置、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 2026-12-28 脱敏结构化访问日志闸（生产闸准备，不叠契约面）
- 判定：正式鉴权、启动闸、客户端IP判定、连接守护已在，但访问
  日志全关（log_message 空转），生产排障无据；直接开默认日志又会
  把验证令牌查询串、邮箱、会话写进日志，本地可推进，故选此件。
- 新增 `access_log.py` 7,418B sha256 `4025a9bc…`：默认关，环境
  `MEMBER_ADMIN_ACCESS_LOG_PATH` 给路径才写 JSONL，只记时间/方法/
  脱敏路径/状态/字节/耗时/客户端IP哈希，永不记查询串、Cookie、
  授权头、UA、来源、邮箱、请求体、原始IP；邮箱形/令牌形路径段
  脱敏。文件0600、单代轮换（默认10MB，环境有界可调），符号链接/
  父目录缺失/宽松权限/坏界值具名拒绝不回显、启动退出2，写失败
  只计数丢弃不拖垮响应。app.py 每响应与 send_error 已接线、放行
  面/API 已接线 `access_log`，发布清单实物38→39件；日志齐不等于
  已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 894/894 exit=0（885→894，新增9项：脱敏查询/
  邮箱/令牌段、默认关闸关死、落盘0600哈希IP字段闭合、单代轮换、
  坏配置具名不回显、宽松权限与符号链接拒绝、CLI退出2、实请求
  令牌不入日志、API接线清单39），登记后复跑仍全绿。本地实起
  PORT=8884 带日志路径：health200、login200，日志0600两行、
  令牌查询串不入日志，SIGTERM 优雅退出0；坏日志路径启动具名
  拒绝退出2。app.py 455,581B sha256 `49ea1489…`；verify.py
  252,506B sha256 `80b99eec…`。
- 边界：本地样本未部署，日志齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产日志落点/保留期、部署、生产
  回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 就绪探针闸（生产闸准备，不叠契约面）
- 判定：正式鉴权、预检、备份、发布包、冒烟、启动/IP/连接守护、
  脱敏日志已在，但 /health 200 只证明活着，无就绪探针区分
  「活着」与「可接生产流量」，负载均衡可能把流量打给未过闸
  样本，本地可推进，故选此件。
- 新增 `readiness_probe.py` 2,495B sha256 `1d7bb736…`：/readyz
  六闸未全过/配置卡点/清单不全/未部署任一成立即503具名卡点，
  ready_for_traffic=False，fail-closed；只报卡点名，永不回显值/
  路径/秘密，不安全卡点名具名净化。app.py /readyz 与放行面/API
  已接线 `readiness_probe`，发布清单实物39→40件；探针齐不等于
  已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 902/902 exit=0（894→902，新增8项：本地
  not_ready具名/全闸已部署才ready/清单不全关死/不安全名净化/
  readyz503无秘密/health活着与就绪分开/CLI退出2/API接线清单40）。
  本地实起 PORT=8885：health200、readyz503具名9卡点（六闸0/6+
  配置7+未部署）。app.py 456,474B sha256 `b514ca78…`；verify.py
  254,245B sha256 `30106bc3…`。
- 边界：本地样本未部署，探针齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、负载均衡接线、生产回读、
  法律复核与首次收费等掌舵人放行。

## 2026-12-28 优雅排空闸（生产闸准备，不叠契约面）
- 判定：启动闸、就绪探针已在，但 SIGTERM 直接 shutdown 掐断在途
  请求，就绪面也不翻 draining，负载均衡来不及摘流量，本地可
  推进，故选此件。
- 新增 `drain_guard.py` 4,568B sha256 `b4bb9032…`：停机先翻
  draining（/readyz 立即503具名 draining_shutdown_in_progress、
  业务新请求503具名拒绝、/health 与 /readyz 仍可探），等在途
  请求清零或有界超时再 shutdown；排空秒数环境
  `MEMBER_ADMIN_DRAIN_SECONDS` 默认5、0-30有界，坏配置具名拒绝
  不回显、启动退出2。app.py 在途计数/GET·POST排空闸/readyz卡点/
  信号顺序与放行面/API 已接线 `drain_guard`，发布清单实物
  40→41件；闸齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 912/912 exit=0（902→912，新增10项：默认放行/
  幂等开启/业务拒探针放/在途超时/清零放行/坏配置具名不回显/
  闸关死/CLI退出2/实请求排空503探针答/API接线清单41）。
  本地实起 PORT=8887：health200、readyz503、SIGTERM 优雅退出0；
  坏排空秒数启动具名拒绝退出2。app.py 457,610B sha256
  `a4af2a32…`；verify.py 256,530B sha256 `459d247e…`。
- 边界：本地样本未部署，排空闸齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、负载均衡摘流接线、生产回读、
  法律复核与首次收费等掌舵人放行。

## 2026-12-28 请求关联ID闸（生产闸准备，不叠契约面）
- 判定：脱敏访问日志与审计已在，但每请求无关联ID，生产排障时
  用户报障、响应、访问日志三处对不上号；无条件回显客户端自带
  ID又可注入换行/超长/邮箱令牌形字符串污染日志与响应头，本地
  可推进，故选此件。
- 新增 `request_id.py` 2,216B sha256 `221cb4fd…`：服务端默认
  生成 req_<32hex>，客户端 X-Request-Id 仅严格匹配
  [A-Za-z0-9_-]{8,64} 才沿用，坏值/过短/超长一律丢弃改生成、
  永不回显；ID只作关联不作鉴权、不含用户信息。app.py 每响应
  头回带 X-Request-Id、访问日志同记 request_id 串联，放行面/API
  已接线 `request_id`，发布清单实物41→42件；闸齐不等于已部署，
  六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 923/923 exit=0（912→923，新增11项：生成
  格式/客户端合规沿用/坏值丢弃不回显/过短超长丢弃/闸关死/
  CLI退出2/实请求头生成/实请求客户端沿用/实请求坏值丢弃/
  访问日志串联/API接线清单42），登记后复跑仍全绿。本地实起
  PORT=8888：health200带生成ID、login200、合规客户端ID原样
  回带；PORT=8890 SIGTERM 优雅退出0。app.py 458,303B sha256
  `1d5d4d9a…`；verify.py 259,179B sha256 `d45b0ccf…`；
  access_log.py 7,573B sha256 `38939dea…`。
- 边界：本地样本未部署，关联ID闸齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产日志汇聚/告警接线、
  生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 未捕获异常闸（生产闸准备，不叠契约面）
- 判定：关联ID与脱敏日志已在，但处理函数抛未捕获异常会断连接、
  丢关联ID，协议层 send_error 还回显消息/说明，生产排障与防
  泄漏都缺一闸，本地可推进，故选此件。
- 新增 `error_guard.py` 1,931B sha256 `5118c2c2…`：未捕获异常
  只回通用500 `internal_error`+请求关联ID，异常消息/堆栈/路径/
  秘密永不进响应，响应已开始则只关连接不二次发送；计数只记
  净化后的异常类型名（上限64类）；协议层错误通用化
  `http_<code>` 不回显。app.py handle_one_request/send_error 与
  放行面/API 已接线 `error_guard`，发布清单实物42→43件；闸齐
  不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 931/931 exit=0（923→931，新增8项：类型名
  净化/只计数类型/通用体无细节/闸关死/CLI退出2/实请求500无泄漏
  带关联ID/协议错误通用/API接线清单43），登记后复跑仍全绿。
  本地实起 PORT=8891：health200、BREW方法501通用体带关联ID。
  app.py 459,506B sha256 `03e0b08a…`；verify.py 261,012B
  sha256 `73f6afcc…`。
- 边界：本地样本未部署，异常闸齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产错误汇聚/告警接线、
  生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 聚合指标闸（生产闸准备，不叠契约面）
- 判定：脱敏日志、关联ID、异常闸已在，但无聚合指标面，生产
  排障只能翻日志；直接开 /metrics 又会把原始路径/用户/IP作标签
  泄漏并高基数撑爆，本地可推进，故选此件。
- 新增 `metrics_guard.py` 3,527B sha256 `29c20efa…`：只按闭集
  路由组9/方法3/状态类5/耗时桶6聚合计数与响应字节，原始路径、
  查询串、邮箱、用户、IP、会话、令牌永不作标签；/api/metrics
  仅管理员，未登录401不露计数。app.py 每响应计数、放行面/API
  已接线 `metrics_guard`，发布清单实物43→44件；指标齐不等于
  已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 939/939 exit=0（931→939，新增8项：闭集
  标签无原始泄漏/耗时桶/路由组闭集/闸关死/CLI退出2/未登录401/
  管理员快照/放行API接线清单44）。本地实起 PORT=8892：
  health200、/api/metrics 未登录401。app.py 460,432B sha256
  `7d4487a1…`；verify.py 262,910B sha256 `5d51787a…`。
- 边界：本地样本未部署，指标齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产指标汇聚/告警接线、
  生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 全局限流闸（生产闸准备，不叠契约面）
- 判定：登录/注册/找回各有限流、连接守护限并发，但普通请求无
  总闸，单来源可高频刷页面/API占线程与日志，本地可推进，故选此件。
- 新增 `rate_guard.py` 4,828B sha256 `10830c22…`：单IP固定窗
  每分钟总请求3000/POST600，健康/就绪探针豁免保探活，超限
  429+Retry-After不排队；来源走client_ip判定不可信转发头忽略
  防绕过，状态只记IP哈希前缀、表有界10000防撑爆，环境可调有界
  坏配置具名拒绝。app.py GET/POST入口与放行面/API已接线
  `rate_guard`，发布清单实物44→45件；闸齐不等于已部署，六闸恒
  0/6、deploy_allowed恒False。
- 亲跑 verify 全量 948/948 exit=0（939→948，新增9项：总限流
  拒洪泛/POST更严/健康豁免窗重置/IP哈希不存原文/坏配置具名/
  状态闸关死/CLI退出2/实请求429带Retry-After健康豁免/放行API
  接线清单45）。本地实起 PORT=8893：health200、login200。
  app.py 461,192B sha256 `e5084657…`；verify.py 265,382B
  sha256 `a41232a2…`。
- 边界：本地样本未部署，限流齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产限流界值/代理名单配置、
  生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 响应头一致性闸（生产闸准备，不叠契约面）
- 判定：安全头此前三处各写一份（send_bytes默认、AI脸页、聊天
  模式页），改一漏二即漂移；默认Server头回显Python版本指纹，
  本地可推进，故选此件。
- 新增 `header_guard.py` 4,094B sha256 `86601a19…`：安全头单一
  正本闭集6项，摄像头页变体只差CSP/Permissions两项且具名，
  麦克风恒关；Server只报NexusPrime不带版本；HSTS仅production
  鉴权模式发、本地http不发防误锁，开关坏值/本地强开具名拒绝。
  app.py send_bytes与两摄像头页、放行面/API已接线
  `header_guard`，发布清单实物45→46件；闸齐不等于已部署，
  六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 957/957 exit=0（948→957，新增9项：正本闭集
  摄像头关/变体只差两项/HSTS生产才发/坏配置具名/状态闸关死/
  CLI退出2/实请求无版本指纹/摄像头页变体/放行API接线清单46）。
  本地实起 PORT=8894：health200、Server: NexusPrime无版本、
  Permissions camera=()、无HSTS。app.py 460,462B sha256
  `c26b32e6…`；verify.py 267,966B sha256 `46faa568…`。
- 边界：本地样本未部署，响应头齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产https终结/HSTS生效、
  生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 请求体解析闸（生产闸准备，不叠契约面）
- 判定：post_guard此前只查跨站来源与Content-Length上限，
  Transfer-Encoding（chunked残体污染keep-alive下一请求）、重复
  Content-Length（请求走私）、非表单Content-Type（text/plain
  简单请求绕CSRF前置）、坏UTF-8（下游decode抛错变500）、超多
  字段（parse_qs无上限耗CPU）全漏，本地可推进，故选此件。
- 新增 `body_guard.py` 4,716B sha256 `6f0900c6…`：头先验
  （TE非identity/重复长度/非表单类型具名拒绝），体预读校验
  （UTF-8严格/坏百分号/字段≤64/键闭集/值≤8192字），校验后
  回填BytesIO供下游五十余处原样读体，坏体不回显、连接关死。
  app.py post_guard与放行面/API已接线 `body_guard`，发布清单
  实物46→47件；闸齐不等于已部署，六闸恒0/6、
  deploy_allowed恒False。
- 亲跑 verify 全量 969/969 exit=0（957→969，新增12项：合法
  表单/TE具名/重复长度具名/非表单具名/坏UTF-8与百分号/
  超字段与超值/状态闸关死/CLI退出2/实请求text-plain415/
  实请求chunked具名/实请求坏UTF-8不回显/放行API接线清单47）。
  本地实起 PORT=8895：health200、text/plain POST 415具名、
  login200。app.py 461,349B sha256 `cd8cf54e…`；verify.py
  271,300B sha256 `1765b6a4…`。
- 边界：本地样本未部署，请求体闸齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 2026-12-28 Host头白名单闸（生产闸准备，不叠契约面）
- 判定：此前全站不验Host，post_guard的Origin对比还拿请求自带
  的Host当基准。回环管理员面最怕DNS重绑定——攻击者域名解析到
  127.0.0.1后浏览器带攻击者域名Host直达本地服务；生产经代理
  时伪造Host又能污染重定向与找回链接基准，本地可推进，故选此件。
- 新增 `host_guard.py` 6,886B sha256 `7995aebe…`：Host必须单值、
  格式合法、落在白名单内（默认仅回环三名127.0.0.1/localhost/::1
  任意端口，生产由环境MEMBER_ADMIN_ALLOWED_HOSTS显式给全名单、
  可钉端口、通配符具名拒绝不回显）；缺失/重复/畸形/不在名单
  具名拒绝（不在名单421）；绝对形式请求目标主机须与Host一致。
  app.py parse_request分发前与放行面/API已接线 `host_guard`，
  启动坏配置具名退出2，发布清单实物47→48件；闸齐不等于已
  部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 981/981 exit=0（969→981，新增12项：回环三名
  放行/重绑定名421/缺失重复具名/畸形具名/绝对形式不一致具名/
  配置名单替换默认钉端口/通配配置具名不回显/状态闸关死名单不
  回显/CLI退出2/实请求重绑定421不回显/实请求缺Host400/放行
  API接线清单48），登记后复跑仍全绿。
  本地实起 PORT=8896：health200、伪造Host421具名、login200；
  通配名单环境启动具名拒绝退出2。app.py 462,663B sha256
  `2a5fba83…`；verify.py 274,895B sha256 `39616fdb…`。
- 边界：本地样本未部署，Host闸齐不等于已部署/上线（生产六闸
  仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产名单配置、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 2026-12-28 请求目标/查询闸（生产闸准备，不叠契约面）
- 判定：此前请求目标无长度上限、查询串 parse_qs 无字段上限，控制
  字符/反斜杠/片段/编码穿越段可造成路由歧义；多处把原始查询串
  写进审计详情，搜索词/邮箱/令牌形值会进哈希链落盘，本地可
  推进，故选此件。
- 新增 `url_guard.py` 5,863B sha256 `2634d286…`：目标≤2048字
  （超限414）、查询≤1024字/字段≤32/键闭集不重复/值≤512字，
  路径段解码后 . 或 .. 具名拒绝，编码控制/斜杠/反斜杠、片段、
  反斜杠、坏百分号/UTF-8 具名拒绝不回显；审计详情脱敏只留
  查询键名、邮箱脱敏、≤200字，原始查询值永不进哈希链。
  app.py parse_request 分发前、audit() 与放行面/API 已接线
  `url_guard`，发布清单实物48→49件；闸齐不等于已部署，六闸恒
  0/6、deploy_allowed恒False。
- 亲跑 verify 全量 993/993 exit=0（981→993，新增12项：正常
  目标UTF-8查询/明文与编码穿越/片段反斜杠控制/超长414/重复
  与坏键超字段/审计脱敏/状态闸关死/CLI退出2/实请求穿越400/
  实请求重复键400/实请求超长414/放行API接线清单49），登记后
  复跑仍全绿。本地实起 PORT=8897：health200、穿越400具名、
  login200。app.py 463,281B sha256 `2f1627f0…`；verify.py
  278,021B sha256 `9a17565a…`。
- 边界：本地样本未部署，请求目标闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 2026-12-28 会话守护闸（生产闸准备，不叠契约面）
- 判定：此前会话表是两个无界 dict，只有绝对过期、没有空闲超时，
  过期会话若不再被呈现永不清理，反复登录可无限堆积；cookie 解析
  取第一个 session=，重复 session cookie 歧义时认哪个全凭顺序，
  本地可推进，故选此件。
- 新增 `session_guard.py` 7,046B sha256 `7063ecb3…`：会话表有界
  （默认64，环境 MEMBER_ADMIN_MAX_SESSIONS 有界可调，满员先清
  过期再淘汰最久未用）、绝对过期与空闲超时（默认1800s，环境
  MEMBER_ADMIN_SESSION_IDLE_SECONDS 有界可调）双闸、每次解析
  顺手清扫、cookie 总长≤4096字且 session 必须单值合规格式，
  重复/畸形/超长一律不认 fail-closed，登出吊销全部呈现令牌，
  状态永不回显令牌。app.py 登录/登出/session_user 与放行面/API
  已接线 `session_guard`，启动坏配置具名退出2不回显，发布清单
  实物49→50件；闸齐不等于已部署，六闸恒0/6、deploy_allowed
  恒False。
- 亲跑 verify 全量 1004/1004 exit=0（993→1004，新增11项：有界
  淘汰最久未用/空闲超时清扫/绝对过期/重复cookie关死/畸形与
  超长cookie拒绝/坏配置具名不回显/状态闸关死无令牌/CLI退出2/
  实请求重复cookie401/实请求超长cookie401/放行API接线清单50），
  登记后复跑仍全绿。本地实起 PORT=8898：health200、login200；
  坏会话上限环境启动具名拒绝退出2。app.py 463,477B sha256
  `53bb57f2…`；verify.py 280,987B sha256 `7aa5c274…`。
- 边界：本地样本未部署，会话闸齐不等于已部署/上线（生产六闸仍
  0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产会话界值配置、生产
  回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 HTTPS 协议闸（生产闸准备，不叠契约面）
- 判定：production 模式已发 Secure cookie 与 HSTS，但请求
  scheme 从未判定；应用本体明文 http 只绑回环，生产靠代理终结
  TLS，代理/入口误配 http 时登录密码与会话仍明文进出无察觉；
  无条件信 X-Forwarded-Proto 又可自填冒充加密通道，本地可
  推进，故选此件。
- 新增 `proto_guard.py` 3,559B sha256 `27fd3b5e…`：转发协议头
  仅对端落在可信代理名单（与 client_ip 同一环境名单）内且单值
  单 token 为 http/https 才认，不可信对端转发头忽略，重复/
  逗号链/畸形按 http fail-closed；production 及未知鉴权模式
  下除 /health、/readyz 探针外 scheme 非 https 以 426 具名
  `https_required_in_production` 拒绝，local_demo 不拦。
  app.py parse_request 分发前与放行面/API 已接线
  `proto_guard`，发布清单实物50→51件；闸齐不等于已部署，
  六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1014/1014 exit=0（1004→1014，新增10项：
  不可信伪造https忽略/可信代理https放行/可信http与缺失拒绝/
  重复逗号畸形fail-closed/探针与local_demo豁免未知模式关死/
  状态闸关死/CLI退出2/实请求production http 426探针豁免/
  实请求伪造转发426可信https200/放行API接线清单51），登记后
  复跑仍全绿。本地实起 PORT=8899：health200、login200、
  SIGTERM 优雅退出0。app.py 464,377B sha256 `2fc7a4f6…`；
  verify.py 284,535B sha256 `1d13318a…`。
- 边界：本地样本未部署，协议闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。生产代理/TLS配置、部署、生产
  回读、法律复核与首次收费等掌舵人放行。

## CSRF 严格来源闸（2026-12-28 20:41，生产闸准备）
- 判定：此前 post_guard 只在 Origin 存在时比对、Sec-Fetch-Site
  只拦 cross-site，Origin 缺席即放行；现代浏览器对一切 POST
  都发 Origin，缺席只剩伪造与旧客户端，同站子域 same-site
  带会话 cookie 的跨源 POST 与登录 CSRF 均无防，本地可推进，
  故选此件。
- 新增 `csrf_guard.py` 3,545B sha256 `0ed4de1e…`：
  Sec-Fetch-Site 仅认 same-origin/none，cross-site/same-site/
  畸形/重复具名拒绝；Origin 必须单值、http/https、无路径
  查询、主机与 Host 严格一致；Origin 缺席只许 Referer 同
  主机兜底；两者皆缺具名 `csrf_origin_missing`，坏值永不
  回显。app.py post_guard 与放行面/API 已接线 `csrf_guard`，
  verify/release_smoke 改浏览器式带 Origin，发布清单实物
  51→52件；闸齐不等于已部署，六闸恒0/6、
  deploy_allowed恒False。
- 亲跑 verify 全量 1026/1026 exit=0（1014→1026，新增12项：
  同源放行/缺Origin具名/Referer兜底同主机/same-site与畸形
  拒绝/Origin路径用户信息null拒绝/重复Origin拒绝/状态闸
  关死/CLI退出2/实请求缺Origin403/实请求Referer兜底到
  登录401/实请求same-site403/放行API接线清单52；旧清单
  计数断言同步52），登记后复跑仍全绿。本地实起 PORT=8899：
  health200、缺Origin POST 403具名、带Origin到登录401。
  app.py 464,257B sha256 `c5d2b89c…`；verify.py 288,170B
  sha256 `811bef44…`。
- 边界：本地样本未部署，CSRF闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## Expect 延迟应答闸（2026-12-28 20:43，生产闸准备）
- 判定：此前全站不处理 Expect 头。标准库 parse_request 在
  protocol_version>=HTTP/1.1 时会在 Host/CSRF/请求体等闸之前
  自动回 100 Continue，等于先邀客户端上传请求体再验身份与
  来源；现行 protocol_version=HTTP/1.0 又永不回 100，合规
  客户端只能干等超时才发体。本地可推进，故选此件。
- 新增 `expect_guard.py` 2,885B sha256 `bdcbd285…`：Expect
  只认单值 100-continue 且仅 POST，合规只登记 deferred 不
  立即应答；app.py 覆写 handle_expect_100 永不在闸前自动
  应答，post_guard 的 CSRF 与请求体头校验全过后才在读体前
  发 100 Continue，任一闸拒绝直接回最终错误、不发 100；
  不支持/重复/畸形/非 POST 一律 417 具名拒绝、坏值不回显。
  放行面/API 已接线 `expect_guard`，发布清单实物52→53件；
  闸齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1036/1036 exit=0（1026→1036，新增10项：
  无Expect与合规deferred/不支持重复畸形具名/非POST具名/
  状态闸关死/CLI退出2/实请求过闸才100后登录401/实请求
  CSRF拒绝不发100/实请求不支持417不回显/实请求GET 417/
  放行API接线清单53；旧清单计数断言同步53），登记后复跑
  仍全绿。本地实起 PORT=8900：health200、login200、合规
  Expect 原始套接字首回 HTTP/1.1 100 Continue。
  app.py 465,743B sha256 `45db9304…`；verify.py 292,329B
  sha256 `934753d1…`。
- 边界：本地样本未部署，Expect闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## 请求头总量/单值闸（2026-12-28 20:46，生产闸准备）
- 判定：此前请求头无总量上限。标准库只限单行长度与头个数
  （100 个），单连接仍可堆数 MB 头数据，64 条并发下内存与
  解析 CPU 无界；且 X-Forwarded-For、X-Request-Id 等安全
  单值头重复时 headers.get 只认第一个，代理与应用认哪个
  全凭顺序，歧义无防。本地可推进，故选此件。
- 新增 `request_header_guard.py` 3,712B sha256 `392703f4…`：
  头个数≤64、单值≤8192字、总量≤16384字，超限 431 具名
  拒绝；安全单值头（Host/Content-Length/Content-Type/
  Transfer-Encoding/Origin/Referer/Sec-Fetch-Site/Expect/
  Authorization/X-Forwarded-For/X-Forwarded-Proto/
  X-Forwarded-Host/X-Request-Id）重复 400 具名
  `duplicate_singleton_request_header`，Cookie 多值仍许
  （session_guard 管）；头名须 token、值禁控制字符，坏值
  永不回显。app.py parse_request 分发前与放行面/API 已
  接线 `request_header_guard`，发布清单实物53→54件；
  闸齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1046/1046 exit=0（1036→1046，新增10项：
  正常与Cookie多值放行/重复单值具名/个数单值总量有界/
  坏名控制字符具名/状态闸关死/CLI退出2/实请求重复单值
  400不回显/实请求总量超限431/实请求正常health200/
  放行API接线清单54；旧清单计数断言同步54），登记后
  复跑仍全绿。本地实起 PORT=8901：health200、login200、
  重复 X-Request-Id 原始套接字回 400。app.py 466,638B
  sha256 `6885a731…`；verify.py 295,403B sha256
  `30d31c78…`。
- 边界：本地样本未部署，请求头闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产代理头合并配置、
  生产回读、法律复核与首次收费等掌舵人放行。

## 请求方法/无体方法闸（2026-12-28 20:48，生产闸准备）
- 判定：此前只有 GET/POST 有处理函数，PUT/PATCH/DELETE
  回405、其余方法（HEAD/OPTIONS/TRACE/CONNECT/生造方法）
  由标准库回501，且都不在分发前统一关死；GET 带
  Content-Length/Transfer-Encoding 请求体时无人读体，
  keep-alive 下残体会被当成下一条请求解析，造成请求
  走私/连接去同步。本地可推进，故选此件。
- 新增 `method_guard.py` 2,980B sha256 `78c99f0c…`：方法
  闭集只认 GET/POST（大小写严格），GET 必须无体（长度
  缺席或0、无传输编码），其余方法405具名
  `method_not_allowed` 带 Allow: GET, POST，GET 带体/
  传输编码/坏长度400具名拒绝，坏值永不回显，拒绝关
  连接。app.py parse_request 分发前与放行面/API 已接线
  `method_guard`，发布清单实物54→55件；闸齐不等于已
  部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1057/1057 exit=0（1046→1057，新增11项：
  GET/POST放行/其它方法405/GET带体具名/GET坏长度具名/
  状态闸关死/CLI退出2/实请求GET带体400不回显/实请求
  TRACE405带Allow/实请求HEAD405/实请求正常health200/
  放行API接线清单55；旧清单计数断言同步55，BREW 期望
  由501同步405），登记后复跑仍全绿。本地实起 PORT=8902：
  health200、login200、TRACE原始套接字回405、GET带体回
  400。app.py 467,469B sha256 `806458e7…`；verify.py
  298,463B sha256 `6e76e621…`。
- 边界：本地样本未部署，方法闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## HTTP 版本闸（2026-12-28 20:51，生产闸准备）
- 判定：此前不验请求版本。标准库只对 HTTP/2.0 以上回 505，
  HTTP/1.2、HTTP/1.9、HTTP/0.9 及大小写/前导零等变体仍会
  进入分发；生产经代理时代理与应用对同一请求行认的版本
  不一致，keep-alive、请求体与头语义可能去同步。且实测
  HTTP/0.9 时标准库连状态行与响应头都不发、只回裸体，
  拒绝语义含糊。本地可推进，故选此件。
- 新增 `version_guard.py` 1,893B sha256 `c0e7d7f7…`：版本
  闭集只认精确 HTTP/1.0 与 HTTP/1.1，其余 505 具名
  `http_version_not_supported` 拒绝并关连接、坏版本不回显。
  app.py parse_request 分发前接线，并覆写
  send_response_only/send_header/end_headers 使 0.9 拒绝也
  恒带状态行与头；放行面/API 已接线 `version_guard`，
  发布清单实物55→56件；闸齐不等于已部署，六闸恒0/6、
  deploy_allowed恒False。
- 亲跑 verify 全量 1066/1066 exit=0（1057→1066，新增9项：
  1.0/1.1放行/其它与变体具名505/状态闸关死/CLI退出2/
  实请求1.9回505不回显/实请求0.9回505带状态行/实请求
  1.0 health200/实请求正常health200/放行API接线清单56；
  旧清单计数断言同步56），登记后复跑仍全绿。本地实起
  PORT=8903：health200、login200、1.9与0.9原始套接字回
  505、1.0回200。app.py 469,480B sha256 `4fb93c8b…`；
  verify.py 300,622B sha256 `4674a81e…`。
- 边界：本地样本未部署，版本闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产代理版本配置、
  生产回读、法律复核与首次收费等掌舵人放行。

## 协议升级/Connection 令牌闸（2026-12-28 20:53，生产闸准备）
- 判定：此前不验 Upgrade、HTTP2-Settings、Sec-WebSocket-* 与
  Connection 令牌。应用只说 HTTP/1.0/1.1 的 GET/POST，升级
  请求会被当普通请求分发；生产经代理时，代理可能按升级
  语义切换协议而应用仍按普通请求解析，连接语义去同步。
  Connection 未知/冲突令牌（close 与 keep-alive 并存、点名
  要剥的头名）同理，代理与应用认法不一致。本地可推进，
  故选此件。
- 新增 `upgrade_guard.py` 3,359B sha256 `8453907f…`：升级头
  （Upgrade/HTTP2-Settings/Sec-WebSocket-*）一律 501 具名
  `protocol_upgrade_not_supported`；Connection 只认
  keep-alive/close 单义令牌，未知/重复/冲突/畸形令牌 400
  具名拒绝，坏值永不回显。app.py parse_request 分发前与
  放行面/API 已接线 `upgrade_guard`，发布清单实物56→57件；
  闸齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1075/1075 exit=0（1066→1075，新增9项：
  无升级与 keep-alive/close 放行/升级头具名501/Connection
  令牌具名400/状态闸关死/CLI退出2/实请求升级501不回显/
  实请求冲突令牌400/实请求正常health200/放行API接线
  清单57；旧清单计数断言同步57），登记后复跑仍全绿。
  本地实起 PORT=8904：health200、login200、Upgrade 原始
  套接字回 501。app.py 470,416B sha256 `d6926528…`；
  verify.py 303,662B sha256 `76f5c545…`。
- 边界：本地样本未部署，升级闸齐不等于已部署/上线（生产
  六闸仍0/6），sellable=0、charging=false、purchasable=false、
  price=null，真数0/118未翻。部署、生产代理升级配置、
  生产回读、法律复核与首次收费等掌舵人放行。

## 请求内容编码闸（2026-12-28 20:55，生产闸准备）
- 判定：此前不验 Content-Encoding。应用只解析明文表单体，
  gzip/br 等压缩体会被当原样字节喂给表单解析；生产经代理
  时，代理可能先解压再转发或按压缩语义记账，代理与应用对
  同一请求体的认法不一致，校验对象与实际处理对象可能不是
  同一份字节。本地可推进，故选此件。
- 新增 `encoding_guard.py` 2,722B sha256 `20fe7556…`：只认
  缺席或单值 identity，压缩编码415具名
  `unsupported_content_encoding`，重复/畸形400具名拒绝，
  坏值永不回显；Content-Encoding 并入请求头单值闭集。
  app.py parse_request 分发前与放行面/API 已接线
  `encoding_guard`，发布清单实物57→58件；闸齐不等于已
  部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1084/1084 exit=0（1075→1084，新增9项：
  缺席/identity放行/压缩具名415/重复畸形具名400/状态闸
  关死/CLI退出2/实请求压缩415不回显/实请求identity
  health200/实请求正常health200/放行API接线清单58；旧
  清单计数断言同步58），登记后复跑仍全绿。本地实起
  PORT=8905：health200、login200、gzip原始套接字回415。
  app.py 471,135B sha256 `5dd166b2…`；verify.py 306,411B
  sha256 `87a33dd8…`。
- 边界：本地样本未部署，内容编码闸齐不等于已部署/上线
  （生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产代理编码配置、生产回读、法律复核与首次收费等掌舵人
  放行。

## 非正典转发头闸（2026-12-28 20:57，生产闸准备）
- 判定：客户端 IP 与协议判定只认正典 X-Forwarded-For /
  X-Forwarded-Proto 且仅可信代理对端才认。此前 Forwarded
  （RFC7239）、X-Real-IP、CF-Connecting-IP、True-Client-IP、
  X-Forwarded-Host 等非正典转发头无人验：生产经代理时，
  代理/CDN 可能按这些头记真实 IP/主机并据此限流或审计，
  应用却完全忽略，同一请求两处认的来源不一致；攻击者也可
  自填污染上游日志与限流桶。本地可推进，故选此件。
- 新增 `forwarded_guard.py` 2,709B sha256 `afb926e6…`：
  非正典转发头闭集一律 400 具名
  `noncanonical_forwarded_header` 拒绝并关连接、坏值不回显；
  正典两头仍走可信代理判定。app.py parse_request 分发前与
  放行面/API 已接线 `forwarded_guard`，发布清单实物58→59件；
  闸齐不等于已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1093/1093 exit=0（1084→1093，新增9项：
  正典/缺席放行/非正典具名400/大小写不敏感具名400/状态闸
  关死/CLI退出2/实请求X-Real-IP 400不回显/实请求Forwarded
  400不回显/实请求正常health200/放行API接线清单59；旧清单
  计数断言同步59），登记后复跑仍全绿。本地实起 PORT=8906：
  health200、login200、X-Real-IP原始套接字回400。app.py
  471,873B sha256 `1971141b…`；verify.py 309,001B sha256
  `c0252f08…`。
- 边界：本地样本未部署，非正典转发头闸齐不等于已部署/上线
  （生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、生产
  代理转发头配置、生产回读、法律复核与首次收费等掌舵人放行。

## 请求行语法闸（2026-12-28 20:59，生产闸准备）
- 判定：方法/目标/版本已有各闸，但原始请求行语法无人验。
  标准库按空白切词，容忍多空格、制表符分隔、裸 LF 换行与
  行首尾空白；生产经代理时，代理可能严格拒绝、合并空白或
  按另一套切词认请求，同一字节流在代理与应用两处认出的
  方法/目标/版本不一致，是请求走私与连接去同步入口。
  本地可推进，故选此件。
- 新增 `request_line_guard.py` 3,386B sha256 `0aa7cf1b…`：
  精确语法 METHOD SP TARGET SP VERSION CRLF，单空格分隔、
  纯 ASCII、无控制字符、长度≤4096B、与已解析三元组逐字
  一致；畸形400具名 `malformed_request_line`、不一致400
  `request_line_mismatch`、超长414，坏值不回显。app.py
  parse_request 分发前与放行面/API 已接线
  `request_line_guard`，发布清单实物59→60件；闸齐不等于
  已部署，六闸恒0/6、deploy_allowed恒False。
- 亲跑 verify 全量 1103/1103 exit=0（1093→1103，新增10项：
  精确语法放行/多空格制表符裸LF具名400/非ASCII与不一致
  具名400/超长414/状态闸关死/CLI退出2/实请求双空格400
  不回显/实请求制表符400/实请求正常health200/放行API
  接线清单60；旧清单计数断言同步60，首跑8红全为旧计数
  未同步、修后全绿），登记后复跑仍全绿。本地实起
  PORT=8907：health200、login200、双空格原始套接字回400。
  app.py 472,746B sha256 `324fb06c…`；verify.py 311,728B
  sha256 `b57c0ac8…`。
- 边界：本地样本未部署，请求行闸齐不等于已部署/上线
  （生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产代理请求行配置、生产回读、法律复核与首次收费等
  掌舵人放行。

## 未用凭证头闸（2026-12-28 21:01，生产闸准备）
- 判定：鉴权只认 Cookie 会话，Authorization/
  Proxy-Authorization 全站无处消费。此前带凭证头照常分发：
  生产经代理时，代理可能按 Basic/Bearer 认身份、记审计或
  剥头转发，应用却完全忽略，同一请求两处认的身份不一致；
  攻击者也可借此喷洒凭证、把令牌送进上游日志。出站生产
  回读的 Bearer 头是客户端请求，不受影响。本地可推进，
  故选此件。
- 新增 `authz_header_guard.py` 2,225B sha256 `07c0b57a…`：
  未用凭证头一律400具名 `unused_credential_header` 拒绝
  并关连接、坏值不回显。app.py parse_request 分发前与
  放行面/API 已接线 `authz_header_guard`，发布清单实物
  60→61件；闸齐不等于已部署，六闸恒0/6、deploy_allowed
  恒False。
- 亲跑 verify 全量 1111/1111 exit=0（1103→1111，新增8项：
  缺席放行/Authorization与Proxy-Authorization具名400/状态
  闸关死/CLI退出2/实请求Authorization 400不回显/实请求
  Proxy-Authorization 400不回显/实请求正常health200/放行
  API接线清单61；旧清单计数断言同步61），登记后复跑仍
  全绿。本地实起 PORT=8908：health200、login200、
  Authorization原始套接字回400。app.py 473,515B sha256
  `8a789be8…`；verify.py 314,092B sha256 `e2c7c961…`。
- 边界：本地样本未部署，未用凭证头闸齐不等于已部署/上线
  （生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产代理鉴权配置、生产回读、法律复核与首次收费等
  掌舵人放行。

## 未用条件/范围头闸（2026-12-28 21:04，生产闸准备）
- 判定：响应不发 ETag/Last-Modified、Cache-Control 恒
  no-store，无 206/304/412 语义，Range/If-Range/If-Match/
  If-None-Match/If-Modified-Since/If-Unmodified-Since 全站
  无处消费。此前带条件头照常分发回全量：If-Match 并发写
  前置条件被静默忽略是假保护，Range/条件省流量预期落空；
  生产经代理/缓存时上游可能按条件语义回 304/206 或剥头，
  同一请求两处认的语义不一致。本地可推进，故选此件。
- 新增 `conditional_guard.py` 2,488B sha256 `8bd9cf47…`：
  未用条件/范围头一律400具名 `unused_conditional_header`
  拒绝并关连接、坏值不回显。app.py parse_request 分发前
  与放行面/API 已接线 `conditional_guard`，发布清单实物
  61→62件；闸齐不等于已部署，六闸恒0/6、deploy_allowed
  恒False。
- 亲跑 verify 全量 1119/1119 exit=0（1111→1119，新增8项：
  缺席放行/Range与If-Match等具名400/状态闸关死/CLI退出2/
  实请求Range 400具名/实请求If-Match 400不回显/实请求正常
  health200/放行API接线清单62；旧清单计数断言同步62，
  首跑8红全为旧计数未同步、修后全绿），登记后复跑仍全绿。
  本地实起 PORT=8909：health200、login200、Range原始套接字
  回400、SIGTERM优雅退出0。app.py 474,290B sha256
  `f44626c1…`；verify.py 316,439B sha256 `4795dab0…`。
- 边界：本地样本未部署，未用条件/范围头闸齐不等于已部署/
  上线（生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产缓存/代理条件语义配置、生产回读、法律复核与首次
  收费等掌舵人放行。

## 未用完整性摘要头闸（2026-12-28 21:06，生产闸准备）
- 判定：应用不计算也不校验任何请求体/表示摘要，
  Content-Digest/Repr-Digest/Want-Content-Digest/
  Want-Repr-Digest/Digest/Want-Digest/Content-MD5 全站
  无处消费。此前带摘要头照常分发：客户端以为请求体
  完整性已被校验、或以为服务端会回摘要供核对，应用却
  静默忽略，完整性保护是假的；生产经代理时上游可能按
  摘要语义校验、剥头或记审计，同一请求两处认的完整性
  不一致，被篡改表单体也能借摘要头显得可信。本地可
  推进，故选此件。
- 新增 `integrity_guard.py` 2,451B sha256 `ccb72c40…`：
  未用完整性摘要头一律400具名 `unused_integrity_header`
  拒绝并关连接、坏值不回显。app.py parse_request 分发前
  与放行面/API 已接线 `integrity_guard`，发布清单实物
  62→63件；闸齐不等于已部署，六闸恒0/6、deploy_allowed
  恒False。
- 亲跑 verify 全量 1127/1127 exit=0（1119→1127，新增8项：
  缺席放行/Digest与Content-MD5等具名400/状态闸关死/CLI
  退出2/实请求Content-Digest 400不回显/实请求Content-MD5
  400不回显/实请求正常health200/放行API接线清单63；旧
  清单计数断言31处同步63），登记后复跑仍全绿。本地实起
  PORT=8911：health200、login200；PORT=8910 Content-Digest
  原始套接字回400、SIGTERM优雅退出。app.py 475,079B
  sha256 `f70fc969…`；verify.py 318,856B sha256
  `6c49d27d…`。
- 边界：本地样本未部署，未用完整性摘要头闸齐不等于已部署/
  上线（生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产代理摘要语义配置、生产回读、法律复核与首次收费等
  掌舵人放行。

## Accept 内容协商闸（2026-12-28 21:08，生产闸准备）
- 判定：此前 29 处 HTML/JSON 分流全是子串匹配
  `"text/html" in Accept`——客户端明写 text/html;q=0
  拒绝 HTML 仍回 HTML 页，text/htmlx 近似串也误判，
  q 值与特异性全被忽略，协商是假的；生产经代理/
  客户端 SDK 时，明确只要 JSON 的调用方拿到 HTML 页
  解析失败，明拒 HTML 还被回 HTML 违背协议。本地可
  推进，故选此件。
- 新增 `accept_guard.py` 3,388B sha256 `dbd10b0a…`：
  正典解析媒体范围与 q 值，exact text/html 优先于
  text/*，同特异性冲突取最严（q=0 拒绝胜），只有
  显式 text/html 或 text/* 且 q>0 才回 HTML；缺席、
  */*、application/json、畸形条目一律 JSON（保持
  既有 API 客户端默认不翻面），坏值不回显。app.py
  29 处分流改走 `accept_guard.wants_html`、放行面/
  API 已接线，发布清单实物 63→64件；闸齐不等于
  已部署，六闸恒0/6、deploy_allowed 恒False。
- 亲跑 verify 全量 1136/1136 exit=0（1127→1136，
  新增9项：显式 HTML 与 text/* 放行/q=0 明拒胜/
  缺席通配 JSON 畸形回 JSON/状态闸关死/CLI退出2/
  实请求 q=0 回 JSON 不回 HTML/实请求显式 HTML 回
  页/实请求正常 health200/放行 API 接线清单64；
  旧清单计数断言同步64），登记后复跑仍全绿。本地
  实起 PORT=8912：health200、login200、/forgot
  Accept text/html;q=0 回200 application/json。
  app.py 474,951B sha256 `0403ccf9…`；verify.py
  321,631B sha256 `ab19a0ef…`。
- 边界：本地样本未部署，协商闸齐不等于已部署/上线
  （生产六闸仍0/6），sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。部署、
  生产代理协商配置、生产回读、法律复核与首次收费等
  掌舵人放行。

## 骨架多语言文案目录补完（2026-12-28 21:12，真缺口非闸件）
- 判定：主席纠正停刷同类生产闸件（降智面板36分扣分项）。
  换骨架验收具名缺口4「多语言文案未译完」：此前只有12语言
  闭集与14文案键契约、无一条真译文，目录完整恒假。
- 补完 `skeleton_i18n.py` 11,679B sha256 `380a4ca7…`：
  12语言×14键=168条真译文目录，闭合校验每语言每键非空；
  payload/API 带 catalogue 与 entry_total=168，预览按所选
  语言回 messages，页面显示168条已译完与各语言中心大脑。
  范围明标：只骨架文案键译完，全驾驶舱界面文案未译完
  full_ui_copy_translated=False，卡点改名
  full_ui_copy_not_translated_yet，不冒充完整。
- 亲跑 verify 全量 1136/1136 exit=0（强化既有 i18n 断言：
  目录168闭合/每语言14键非空/中文指示灯译文/预览回译文，
  不增检查件数刷数）。本地实起 PORT=8913：health200、
  登录302、i18n页168条、API 168/True/False 法语指示灯
  译文在、sellable=0。app.py 475,269B `e9af2831…`；
  verify.py 322,061B `73097f01…`。
- 边界：本地样本未部署，目录补完不等于设计接入/上线，
  生产六闸仍0/6、deploy_allowed恒False，sellable=0、
  charging=false、purchasable=false、price=null，
  真数0/118未翻。对话引擎接线、全界面文案、部署、生产
  回读、法律复核与首次收费等掌舵人放行。

## 对话待处理队列（2026-12-28 21:13，骨架缺口2真活非闸件）
- 判定：骨架验收具名缺口2「对话引擎未接线」此前问答/搜索
  发送后只回预览响应、登记即消失，引擎日后无件可消费。
  本件不接引擎、不编答案，先把待处理件真登记成队列。
- 扩 `skeleton_input.py` 20,634B sha256 `da5d49cb…`（不新增
  文件、发布清单仍64件）：PendingDialogueQueue 有界1000待
  处理，问答/搜索发送入队、预览不入队、导航不入队、预留
  灰显403不入队；幂等键同键同文回同一 dialogue_id、同键
  异文具名冲突；可取消；环境 MEMBER_ADMIN_DIALOGUE_QUEUE_PATH
  给路径则0600原子落盘、重启恢复、损坏/符号链接具名拒绝，
  无路径内存样本明标。私密原文只在队列记录，状态/审计不带
  原文。answer恒None、engine_wired恒False、executed恒False。
- app.py 发送/取消接线，底部输入页显示队列待处理/已取消数
  与发送登记按钮，API 带 dialogue_queue 状态（无原文）。
- 亲跑 verify 全量 1142/1142 exit=0（1136→1142，新增6项：
  落盘幂等无假答案/冲突与取消/发送入队/重复幂等/状态无
  原文/取消入队件）。本地实起 PORT=8914：health200、
  login200。app.py 477,329B `a5f266c9…`；verify.py
  324,604B `42584551…`。
- 边界：本地样本未部署，队列齐不等于对话引擎已接线/上线，
  生产六闸仍0/6、deploy_allowed恒False，sellable=0、
  charging=false、purchasable=false、price=null，真数
  0/118未翻。引擎真接线、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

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

## 找回密码待处理落盘（2026-12-28 21:18，骨架缺口6真活非闸件）
- 判定：骨架验收具名缺口6「本地样本数据」中找回密码待处理
  此前只在内存，重启静默丢失全部待投递重置；注册/对话队列/
  观测账都已落盘，唯此件没落。本件不发邮件、不改密码、不建
  正式账号，只补持久化。
- 扩 `password_reset.py` 9,956B sha256 `9cbed69d…`（不新增
  文件、发布清单仍64件）：环境
  `MEMBER_ADMIN_PASSWORD_RESET_PATH` 给路径则哈希-only记录
  0600原子落盘、重启恢复、过期加载清扫、损坏/符号链接具名
  拒绝，无路径内存样本明标 `memory_sample`。写失败回滚且
  已知/未知邮箱同回具名错误（未知也走保存），写路径不成为
  枚举旁路；公开面永不带 token_hash。app.py 接环境路径，
  payload 带 durable/persistence_mode，页面明标。
- 亲跑 verify 全量 1152/1152 exit=0（1147→1152，新增5项：
  落盘重启恢复0600哈希-only/过期加载清扫/损坏符号链接具名/
  写失败同结果回滚/payload持久化明标），登记后复跑仍全绿。
  本地实起 PORT=8916（带落盘路径）：health200、login200、
  /forgot200 待投递；重启 PORT=8917 后待处理1件恢复，
  文件600。app.py 480,102B `6e7ec8b2…`；verify.py
  330,194B `c9f301ed…`。
- 边界：本地样本未部署，落盘齐不等于邮件投递/正式鉴权已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。邮件投递、正式鉴权、部署、生产回读、法律
  复核与首次收费等掌舵人放行。

## 34面名称多语言目录（2026-12-28 21:20，骨架缺口4真活非闸件）
- 判定：骨架验收具名缺口4「全界面文案未译完」此前只有骨架
  14键168条，34面导航名称无一条译文，皮肤日后无面名可渲染。
  本件译导航层真文案，不叠契约、不刷闸件。
- 扩 `skeleton_i18n.py` 24,649B sha256 `79ea252f…`（不新增
  文件、发布清单仍64件）：FACE_IDS 34面闭集与
  FACE_CATALOGUE 12语言×34面=408条真译文，闭合校验每语言
  每面非空；payload/API 带 face_catalogue 与
  face_catalogue_entry_total=408，预览按所选语言回
  face_labels，i18n页显示408条与英文面名。范围明标：只导航
  面名译完，页面正文文案未译完
  `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1152/1152 exit=0（强化既有 i18n 断言：
  面名目录408闭合/每语言34面非空/中英知识教学译文/预览回
  34面名，不增检查件数刷数），登记后复跑仍全绿。本地实起
  PORT=8918：health200、login200。app.py 480,304B
  `935f1bf8…`；verify.py 330,802B `12a41440…`。
- 边界：本地样本未部署，面名目录齐不等于全界面已译/设计接入/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。页面正文文案、部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## 核实观测三区接线（2026-12-28 21:24，骨架缺口3真活非闸件）
- 判定：核实观测账此前只顶栏消费，左栏徽标/右栏图表/中心
  星数入账后仍静态具名空，账与三区断线。本件不接生产源、
  不抓取、不编数，只把三槽接回各自区域。
- app.py 新增 observation_slot(kind) 唯一读账口：左栏 payload/
  页面读 badge 槽、右栏读 chart 槽、中心舞台读 star_count 槽，
  无记录具名空、陈旧标年龄不冒充新鲜、production_connected
  恒 False；不新增文件、发布清单仍64件。
- 亲跑 verify 全量 1156/1156 exit=0（1152→1156，新增4项：
  徽标槽接左栏新鲜值3/图表槽右栏具名空/星数槽中心具名空/
  左栏页面显示徽标槽）。本地实起 PORT=8919：health200、
  login200。app.py 481,659B `4c1b9d80…`；verify.py
  332,192B `c3a87e00…`。
- 边界：本地样本未部署，三区接线不等于生产数据源已接/上线，
  生产六闸仍0/6、`deploy_allowed`恒False，`sellable=0、
  charging=false、purchasable=false、price=null`，真数
  0/118未翻。生产源真接线、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 持久层六路备份补齐（2026-12-28 21:26，骨架缺口6/2/3真活非闸件）
- 判定：找回密码落盘、对话待处理队列、核实观测账三件新持久层
  此前不在 persistence_backup.SOURCES 与 release_preflight
  PERSISTENCE_ENVS 内，备份演练只备三路、预检不报三路缺失，
  恢复时会静默丢找回/队列/观测。本件不新增文件、不叠面，
  只把三路补进既有备份与预检清单。
- persistence_backup.py 9,416B `5148ab92…`：SOURCES 三路→六路
  （+password_reset/dialogue_queue/observation），漏一路具名
  `*_path_missing_memory_sample` 拒绝、不静默少备；manifest/
  校验/恢复预览随六路闭合。release_preflight.py 4,095B
  `334dcdc2…`：PERSISTENCE_ENVS 三→六，缺失逐路具名卡点。
  发布清单仍64件。
- 亲跑 verify 全量 1157/1157 exit=0（1156→1157，新增1项：
  缺观测账具名拒绝且不落半包；强化预检三路缺失卡点与六路
  entries 断言）。本地实起 PORT=8920：health200、login200。
  app.py 481,659B `4c1b9d80…` 未改；verify.py 333,446B
  `2bc337da…`。
- 边界：本地样本未部署，六路备份齐不等于备份四证已过/上线，
  生产六闸仍0/6、`deploy_allowed`恒False，`sellable=0、
  charging=false、purchasable=false、price=null`，真数
  0/118未翻。真恢复、部署、生产回读、法律复核与首次收费
  等掌舵人放行。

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

## 两内部群消息落盘（2026-12-28 21:30，骨架缺口6真活非闸件）
- 判定：两内部群（日常协同/开发）消息此前只入本地内存样本，
  重启静默丢失全部群消息；注册/找回/对话队列/观测账都已落盘，
  唯群消息没落。本件不接实时、不冒充生产群聊，只补持久化。
- app.py 内 GroupMessageStore（不新增文件、发布清单仍64件）：
  环境 `MEMBER_ADMIN_GROUP_MESSAGES_PATH` 给路径则有界1000条/群
  0600原子落盘、重启恢复、损坏/符号链接具名拒绝、写失败回滚，
  无路径内存样本明标 `memory_sample`；payload/页面带
  durable/persistence_mode。备份与发布预检清单六路→七路
  （+group_messages），漏一路具名拒绝不静默少备。
  persistence_backup.py 9,500B `04c89c33…`；
  release_preflight.py 4,151B `a6f6b512…`。
- 亲跑 verify 全量 1164/1164 exit=0（1160→1164，新增4项：
  落盘重启恢复0600/损坏符号链接具名/写失败回滚/内存样本明标；
  强化预检群消息缺失卡点与七路 entries 断言）。本地实起
  PORT=8921（带落盘路径）：health200、login200、登录302、
  发群消息200 durable file_0600、群页明标0600落盘、重启恢复
  末条消息、文件600。app.py 486,690B `293e6b48…`；
  verify.py 336,351B `7af7cc9b…`。
- 边界：本地样本未部署，群消息落盘齐不等于实时群聊已接/上线，
  矩阵社交仍 OFF_RESERVED，生产六闸仍0/6、
  `deploy_allowed`恒False，`sellable=0、charging=false、
  purchasable=false、price=null`，真数0/118未翻。实时接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 隐私同意/导出/删除申请落盘（2026-12-28 21:31，骨架缺口6真活非闸件）
- 判定：用户数据主权面的聚合同意、导出申请、删除申请此前只在
  内存，重启静默丢失全部待处理申请——删除申请登记丢了等于用户
  行使权利的记录没了。注册/找回/对话队列/观测账/群消息都已
  落盘，唯隐私面没落。本件不接生产导出/删除、不冒充执行，
  只补持久化；同意默认关不因落盘翻转。
- privacy.py 8,474B `e63008bd…`（不新增文件、发布清单仍64件）：
  环境 `MEMBER_ADMIN_PRIVACY_PATH` 给路径则有界导出100条0600
  原子落盘、重启恢复、损坏/符号链接/属主不符具名拒绝、写失败
  回滚（同意写失败保持原值），无路径内存样本明标
  `memory_sample`；payload/页面带 durable/persistence_mode。
  备份与发布预检清单七路→八路（+privacy），漏一路具名拒绝
  不静默少备。persistence_backup.py `bc36a98c…`；
  release_preflight.py `d8c0e635…`。
- 亲跑 verify 全量 1168/1168 exit=0（1164→1168，新增4项：
  落盘重启恢复0600/损坏符号链接具名/写失败回滚同意保持关/
  内存样本明标默认关；强化预检隐私缺失卡点与八路 entries
  断言）。本地实起 PORT=8922（带落盘路径）：health200、
  登录302、同意200 file_0600、删除申请200、文件600、重启后
  同意与删除待处理恢复、sellable=0。app.py 486,882B
  `1fd4123a…`；verify.py 338,593B `7c4f3850…`。
- 边界：本地样本未部署，隐私落盘齐不等于生产导出/删除已接/
  上线，非脱敏全量仍不用，生产六闸仍0/6、
  `deploy_allowed`恒False，`sellable=0、charging=false、
  purchasable=false、price=null`，真数0/118未翻。生产导出/
  删除执行、部署、生产回读、法律复核与首次收费等掌舵人放行。

## 找回密码页正文多语言（2026-12-28 21:33，骨架缺口4真活非闸件）
- 判定：缺口4「全界面文案未译完」此前只有登录页正文一面
  （108条）真渲染，找回密码页（公开面 /forgot）正文仍只有中文，
  非中文用户走找回流程看不懂防枚举与未接线说明。本件译第二面。
- skeleton_i18n.py 49,275B `02f866a7…`：FORGOT_CATALOGUE
  12语言×14键=168条真译文闭合（标题/横幅/正文/邮箱/提交/
  待投递标题/空态/四列名/卡点/回驾驶舱/管理员登录），横幅硬闸词
  sellable=0/charging=false 各语言原文保留；forgot_copy 未知语言
  具名回退英文。payload/preview 带 forgot_catalogue/forgot_copy，
  page_bodies_translated=["login","forgot"]。
- app.py 487,542B `00a0dc52…`：/forgot?lang=xx 与
  /cockpit/password-reset?lang=xx 真渲染对应语言正文+html lang+
  12语言切换链接，未知语言页上明标 named_fallback_to_default_en
  不静默；表单 action 带 lang，POST 回页保语言；防枚举/不发邮件/
  不改密码/哈希-only 口径各语言同义不翻转；i18n页显示168条与
  亲看链接。其余页面正文未译完 full_ui_copy_translated=False。
- 亲跑 verify 全量 1171/1171 exit=0（1168→1171，新增3项实请求：
  法语真渲染/未知具名回退/中文默认；强化 i18n 闭合与预览断言：
  168闭合/每语言14键非空/横幅硬闸词/中法提交文案）。本地实起
  PORT=8923：health200、/forgot?lang=de 德文提交文案+lang=de+
  sellable=0 在、/forgot?lang=fr 200。verify.py 339,942B
  `ad889689…`。
- 边界：本地样本未部署，找回页译完不等于邮件投递/正式鉴权已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。邮件投递、正式鉴权、部署、生产回读、法律复核
  与首次收费等掌舵人放行。

## 会员注册页正文多语言（2026-12-28，骨架缺口4真活非闸件）
- 判定：缺口4「全界面文案未译完」此前登录/找回两面正文真渲染，
  会员注册页（公开面 /register）正文仍只有中文，非中文用户看不懂
  一邮箱一账号与未开通说明。本件译第三面，不叠新面、不刷闸件。
- skeleton_i18n.py 64,019B `0e282afa…`：REGISTER_CATALOGUE
  12语言×16键=192条真译文闭合（标题/横幅/正文/邮箱/密码/确认/
  提交/待验证标题/空态/四列名/卡点/回驾驶舱/管理员登录），横幅
  硬闸词 sellable=0/charging=false 各语言原文保留；register_copy
  未知语言具名回退英文。payload/preview 带
  register_catalogue/register_copy，
  page_bodies_translated=["login","forgot","register"]；
  i18n_closure 同步纳入 forgot/register 两目录闭合。
- app.py 488,240B `3c1793af…`：/register?lang=xx 与
  /cockpit/registration?lang=xx 真渲染对应语言正文+html lang+
  12语言切换链接，未知语言页上明标 named_fallback_to_default_en
  不静默；表单 action 带 lang，POST 回页保语言；一邮箱一账号/
  不创建正式账号/不发邮件/不收费/盐哈希口径各语言同义不翻转；
  i18n页显示192条与亲看链接。其余页面正文未译完
  full_ui_copy_translated=False。
- 亲跑 verify 全量 1174/1174 exit=0（1171→1174，新增3项实请求：
  法语真渲染/未知具名回退/中文默认；强化 i18n 闭合与预览断言：
  192闭合/每语言16键非空/横幅硬闸词/中法提交文案）。本地实起
  PORT=8925：health200、/register?lang=de 德文提交文案+lang=de+
  sellable=0 在、/register?lang=fr 200。verify.py 341,257B
  `f6bb8081…`。
- 边界：本地样本未部署，注册页译完不等于正式鉴权/邮箱验证已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。正式鉴权、邮箱验证接线、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 邮箱验证页正文多语言（2026-12-28，骨架缺口4真活非闸件）
- 判定：缺口4「全界面文案未译完」此前登录/找回/注册三面正文
  真渲染，邮箱验证页（公开面 /verify-email）正文仍只有中文，
  非中文用户看不懂防枚举与未开通说明。本件译第四面，不叠新面、
  不刷闸件。
- skeleton_i18n.py 79,936B `c2f21c96…`：VERIFY_EMAIL_CATALOGUE
  12语言×17键=204条真译文闭合（标题/横幅/正文/邮箱/令牌/提交/
  重发/登记标题/空态/三列名/待验证/已验证待放行/卡点/回驾驶舱/
  会员注册），横幅硬闸词 sellable=0/charging=false 各语言原文
  保留；verify_email_copy 未知语言具名回退英文。payload/preview
  带 verify_email_catalogue/verify_email_copy，
  page_bodies_translated=["login","forgot","register","verify_email"]；
  i18n_closure 同步纳入本目录闭合。
- app.py 489,010B `73697072…`：/verify-email?lang=xx 与
  /cockpit/email-verification?lang=xx 真渲染对应语言正文+html
  lang+12语言切换链接，未知语言页上明标
  named_fallback_to_default_en 不静默；验证/重发两表单 action
  带 lang，POST 回页保语言；防枚举/令牌哈希-only单次/不创建
  正式账号/不发邮件/不收费口径各语言同义不翻转；i18n页显示
  204条与亲看链接。其余页面正文未译完
  full_ui_copy_translated=False。
- 亲跑 verify 全量 1177/1177 exit=0（1174→1177，新增3项实请求：
  法语真渲染/未知具名回退/中文默认；强化 i18n 闭合与预览断言：
  204闭合/每语言17键非空/横幅硬闸词/中法提交文案）。本地实起
  PORT=8927：health200、/verify-email?lang=de 德文提交文案+
  lang=de+sellable=0 在、/verify-email?lang=fr 200。verify.py
  342,731B `03e90bd5…`。
- 边界：本地样本未部署，邮箱验证页译完不等于邮件投递/正式鉴权
  已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。邮件投递、正式鉴权、部署、生产回读、法律复核
  与首次收费等掌舵人放行。

## 知识教学页正文多语言（2026-12-28，骨架缺口4真活非闸件）

- 判定：缺口4「全界面文案未译完」此前登录/找回/注册/邮箱验证
  四面正文已译真渲染，知识教学页（预留灰显面）正文仍只有中文，
  非中文用户看不懂管理员同灰/融合会员不单独收费/零假课程口径。
  本件译第五面，不叠新面、不刷闸件、不开通预留面。
- skeleton_i18n.py 93,926B `e240c83f…`：TEACHING_CATALOGUE
  12语言×15键=180条真译文闭合（标题/横幅/正文/选国家/选年级/
  选科目/查看/格子/灰显缺口/权限/卡点/headline/具名拒绝/回驾驶舱/
  回用户列表），横幅硬闸词 sellable=0/charging=false 各语言原文
  保留，正文 {total}/{grey} 格子数占位闭合校验；teaching_copy
  未知语言具名回退英文。payload/preview 带
  teaching_catalogue/teaching_copy，
  page_bodies_translated=[login,forgot,register,verify_email,
  teaching]；i18n_closure 同步纳入本目录闭合。国家/年级/科目
  选项标签是数据标签，未译明标，不冒充。
- app.py 489,841B `c531f8ef…`：/teaching?lang=xx 真渲染对应
  语言正文+html lang+12语言切换链接，未知语言页上明标
  named_fallback_to_default_en 不静默；选择表单 hidden lang
  保语言；预留灰显/管理员同灰/融合不单独收费/零假课程/供给链
  口径各语言同义不翻转；i18n页显示180条与亲看链接。其余页面
  正文未译完 full_ui_copy_translated=False。
- 亲跑 verify 全量 1180/1180 exit=0（1177→1180，新增3项实请求：
  法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与预览断言：
  180闭合/每语言15键非空/横幅硬闸词/占位/中法查看文案）。本地
  实起 PORT=8928：health200、login200、未登录 teaching 302。
  verify.py 344,117B `4ac032d8…`。
- 边界：本地样本未部署，知识教学页译完不等于预留面开通/教育
  供给已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。教育供给、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 登录锁定落盘（2026-12-28，骨架缺口6真活非闸件）

- 判定：缺口6「本地样本数据」中登录防爆破失败计数/锁定此前只在
  内存（LOGIN_FAILURES dict），重启即清零，锁定可被重启绕过；
  注册/找回/对话队列/观测账/群消息/隐私都已落盘，唯此件没落。
  本件不改锁定口径、不建正式账号，只补持久化。
- formal_auth.py 13,309B `ad8effa0…`（不新增文件、发布清单仍64件）：
  LoginLockoutStore 环境 MEMBER_ADMIN_LOGIN_LOCKOUT_PATH 给路径则
  哈希键（来源+邮箱 sha256，明文不落盘）0600 原子落盘、重启恢复
  锁定与失败计数、过期加载清扫、损坏/符号链接具名拒绝启动，
  无路径内存样本明标 memory_sample；写失败保留内存锁定并具名
  标记 login_lockout_write_failed_memory_held，不因落盘失败放行；
  永不记密码。
- app.py 489,022B `6ca74f65…`：login_retry_after/
  record_login_failure/clear_login_failures 改走 store，签名与
  429/Retry-After 口径不变。persistence_backup.py 9,622B
  `60738f2a…` 与 release_preflight.py 4,255B `44d3949f…`：
  备份/预检清单八路→九路（+login_lockout），漏一路具名拒绝。
- 亲跑 verify 全量 1184/1184 exit=0（1180→1184，新增4项：锁定
  落盘重启恢复0600哈希键无明文/清零落盘/损坏具名 fail-closed/
  app 内存样本明标；强化预检九路与备份九路 entries 断言）。
  本地实起 PORT=8931 带落盘路径：5次错密码 401×4→429，重启后
  正确密码仍 429，锁文件 0600。verify.py 346,140B `516de064…`。
- 边界：本地样本未部署，锁定落盘不等于正式鉴权已接/上线，生产
  六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次收费
  等掌舵人放行。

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

- 判定：缺口2对话待处理队列此前取消只改状态，私密原文仍永久
  留在0600落盘文件、已取消件无限堆积，用户取消了原文还在。
  本件不接引擎、不编答案，只补取消清原文与墓碑有界。
- skeleton_input.py 22,219B `9b721f9c…`（不新增文件、发布清单
  仍64件）：取消即清 text 只留 text_sha256 哈希墓碑（幂等同键
  同文仍回同一件、同键异文仍具名冲突）；旧文件已取消件带原文
  加载时验哈希后清扫、下次保存落墓碑；已取消墓碑有界1000件
  超限剪最旧，写失败整表回滚不丢待处理；status 明标
  cancelled_text_scrubbed/max_cancelled_tombstones，公开结果带
  text_scrubbed。app.py 491,186B `2efdf8b9…` 输入页明标
  「取消即清私密原文，只留哈希墓碑」。
- 亲跑 verify 全量 1192/1192 exit=0（1190→1192，新增2项：
  取消后落盘文件无原文+墓碑幂等/冲突仍成立、旧取消原文加载
  清扫保存后无原文）。本地实起 PORT=8943：health200、login200。
  verify.py 350,621B `00a08863…`。
- 边界：本地样本未部署，清原文不等于对话引擎已接线/上线，
  answer恒None、engine_wired恒False，生产六闸仍0/6、
  `deploy_allowed`恒False，`sellable=0、charging=false、
  purchasable=false、price=null`，真数0/118未翻。引擎真接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 个人中心设置页正文多语言（2026-12-28，骨架缺口4第八面）

- 判定：缺口4此前七面正文已译真渲染，个人中心设置页正文仍只有
  中文，非中文用户看不懂 BYO-Key 存用户层不进总线、只校验即
  丢弃口径。本件译第八面。
- skeleton_i18n.py 139,395B `d16eed5d…`（不新增文件、发布清单
  仍64件）：SETTINGS_CATALOGUE 12语言×20键=240条真译文闭合，
  横幅硬闸词 `sellable=0/charging=false` 各语言原文保留，
  `{used}/{configured}` 占位闭合校验；未知语言具名回退英文。
  payload/preview 带 settings 目录，`page_bodies_translated`
  八面闭合。账号/档位等数据标签未译明标。
- app.py 492,257B `3e4ae583…`：`/cockpit/settings?lang=xx`
  真渲染对应语言正文+html lang+12语言切换链接，未知语言页上
  明标 `named_fallback_to_default_en` 不静默；两表单 hidden
  ui_lang 保语言、POST 回页保语言；钥匙用户层不进总线/只校验
  即丢弃/不存不回显不入审计/改密码关死口径各语言同义不翻转；
  i18n页显示240条与亲看链接。其余页面正文未译完
  `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1195/1195 exit=0（1192→1195，新增3项实
  请求：法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与
  预览断言：240闭合/每语言20键非空/横幅硬闸词/中法校验
  文案）。本地实起 PORT=8943：health200、未登录 settings
  302 登录墙在。verify.py 351,992B `ea9f9ec4…`。
- 边界：本地样本未部署，设置页译完不等于正式鉴权/BYO-Key
  生产存储已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 用户数据主权页正文多语言（2026-12-28，骨架缺口4第九面）

- 判定：缺口4此前八面正文已译真渲染，用户数据主权页正文仍
  只有中文，非中文用户看不懂同意默认关可撤销、去标识聚合、
  非脱敏全量不用、导出删除只登记口径。本件译第九面。
- skeleton_i18n.py 157,737B `ab74d9d2…`（不新增文件、发布
  清单仍64件）：PRIVACY_CATALOGUE 12语言×16键=192条真译文
  闭合，横幅硬闸词 `sellable=0/charging=false` 各语言原文
  保留，`{consent}/{exports}` 占位闭合校验；未知语言具名
  回退英文。payload/preview 带 privacy 目录，
  `page_bodies_translated` 九面闭合，i18n 闭合同步纳入
  settings/privacy 两目录。
- app.py 493,249B `56103c31…`：`/cockpit/privacy?lang=xx`
  真渲染对应语言正文+html lang+12语言切换链接，未知语言
  页上明标 `named_fallback_to_default_en` 不静默；三表单
  hidden ui_lang 保语言、POST 回页保语言；同意默认关可撤销/
  管理员不看原始/非脱敏全量不用/导出删除只登记不冒充执行
  口径各语言同义不翻转；i18n页显示192条与亲看链接。其余
  页面正文未译完 `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1198/1198 exit=0（1195→1198，新增3项实
  请求：法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与
  预览断言：192闭合/每语言16键非空/横幅硬闸词/中法删除
  文案）。首跑1195/1198，红因实请求 cookie 位置参数写法，
  改关键字后全绿。本地实起 PORT=8945：health200 sellable=0、
  未登录 privacy 401 登录墙在。verify.py 353,529B `2c3adbf9…`。
- 边界：本地样本未部署，主权页译完不等于生产导出/删除已接/
  上线，非脱敏全量仍不用，生产六闸仍0/6、`deploy_allowed`
  恒False，`sellable=0、charging=false、purchasable=false、
  price=null`，真数0/118未翻。生产导出/删除执行、部署、
  生产回读、法律复核与首次收费等掌舵人放行。

## 邮箱验证限流落盘（2026-12-28，骨架缺口6）

- 判定：邮箱验证每来源尝试计数此前只在内存，重启清零，
  防滥用限流可被重启绕过；注册/找回/对话队列/观测账/群消息/
  隐私/登录锁定都已落盘，唯此件没落。本件不发邮件、不建正式
  账号，只补持久化。
- email_verification.py 8,973B `82fd3276…`（不新增文件、发布
  清单仍64件）：环境
  `MEMBER_ADMIN_EMAIL_VERIFICATION_ATTEMPTS_PATH` 给路径则
  sha256(来源)哈希键0600原子落盘、重启恢复限流、过期加载清扫、
  损坏/符号链接具名拒绝启动、写失败保留内存限流具名标记，
  无路径内存样本明标；永不记邮箱/令牌。payload 带
  attempts_durable/persistence_mode/persistence_error。
- app.py 493,493B `897b9a88…` 接环境路径；备份与发布预检
  清单九路→十路（+email_verification_attempts），漏一路具名
  拒绝不静默少备（persistence_backup.py 9,743B `61476a1f…`、
  release_preflight.py 4,324B `d85ae876…`）。
- 亲跑 verify 全量 1202/1202 exit=0（1198→1202，新增4项：
  落盘重启恢复限流0600哈希键无明文/损坏具名/符号链接具名/
  内存样本明标；强化预检十路与备份十路断言）。首跑1201/1202，
  红因固定旧时间戳加载清扫过期，改当前时间后全绿。verify.py
  356,146B `0edab0bb…`。
- 本地实起 PORT=8947（带落盘路径）：health200，11次坏令牌
  200×10→429；重启 PORT=8948 后再验仍429
  email_verification_rate_limited，文件600。
- 边界：本地样本未部署，限流落盘不等于邮件投递/正式鉴权已接/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。邮件投递、正式鉴权、部署、生产回读、法律
  复核与首次收费等掌舵人放行。

## 安全合规案件落盘（2026-12-28，骨架缺口6）

- 判定：安全案件/申诉复核登记此前只在内存列表，重启静默丢失
  全部待复核登记；注册/找回/对话队列/观测账/群消息/隐私/
  登录锁定/邮箱验证限流都已落盘，唯此件没落。本件不处置
  账号、不封禁、不裁决申诉，只补持久化。
- app.py 497,727B `27dc9b58…` 内 `SafetyCaseStore`（不新增
  文件、发布清单仍64件）：环境
  `MEMBER_ADMIN_SAFETY_CASES_PATH` 给路径则有界1000件、0600
  原子落盘、重启恢复、损坏/符号链接具名拒绝、写失败回滚，
  无路径内存样本明标；payload/页面带 durable/persistence_mode，
  `enforced/account_actioned/deployed` 恒False。
- 备份与发布预检清单十路→十一路（+safety_cases），漏一路
  具名拒绝不静默少备（persistence_backup.py 9,813B
  `fbe350da…`、release_preflight.py 4,378B `e54e0ec6…`）。
- 亲跑 verify 全量 1206/1206 exit=0（1202→1206，新增4项：
  落盘重启恢复0600/损坏符号链接具名/写失败回滚/内存样本
  明标不处置；强化预检十一路与备份十一路断言），登记后
  复跑仍全绿。verify.py 358,141B `d87c78a0…`。
- 本地带落盘路径登记案件后重启进程案件恢复、文件600；
  实起 PORT=8949 health200、login200。
- 边界：本地样本未部署，案件落盘不等于安全处置/申诉裁决
  已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。处置执行、正式鉴权、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 21面草稿登记落盘（2026-12-28，骨架缺口6）

- 判定：图表源/媒体源/市场挂单/万物端点/ERP工单/炼金草稿/
  军师简报/意义查询/阿拉丁源/总线路由/大脑草稿/运行线/备份任务/
  通话/引擎/办公/网盘/许可/教育/图纸/放行计划21面登记此前全只在
  内存列表，重启静默丢失全部登记。一件统一存储补齐，不逐面刷件。
- app.py 503,717B `21478848…` 内 DraftCollectionsStore/
  DraftList（不新增文件、发布清单仍64件）：环境
  `MEMBER_ADMIN_DRAFT_COLLECTIONS_PATH` 给路径则21集合有界
  1000件/集合、0600原子落盘、重启恢复、损坏/符号链接具名拒绝、
  写失败回滚具名抛错，无路径内存样本明标；记录形状校验
  （dict/深度/长度有界）防坏件入账。备份与发布预检清单
  十一路→十二路（+draft_collections），漏一路具名拒绝不静默
  少备（persistence_backup.py 9,895B `2159bdbf…`、
  release_preflight.py 4,437B `50816183…`）。
- 亲跑 verify 全量 1210/1210 exit=0（1206→1210，新增4项：
  落盘重启恢复0600/损坏符号链接具名/写失败回滚/内存样本明标；
  强化预检十二路与备份十二路断言），登记后复跑仍全绿。
  verify.py 360,514B `17ca4137…`。
- 本地实起 PORT=8951 health200、login200；带落盘路径拟ERP工单
  后新进程重启恢复标题、文件600。
- 边界：本地样本未部署，草稿落盘不等于各面已接生产/已执行/
  上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。生产接线、部署、生产回读、法律复核与首次
  收费等掌舵人放行。

## 注册+找回限流落盘（2026-12-28，骨架缺口6）

- 判定：注册与找回密码两处每来源尝试计数此前只在内存，
  重启清零，防滥用限流可被重启绕过；登录锁定/邮箱验证限流
  已落盘，唯此两处没落。一件统一补齐，不逐处刷件。本件
  不发邮件、不建正式账号、不改密码，只补持久化。
- registration.py 15,836B `b46e31bf…`、password_reset.py
  12,265B `71289761…`：尝试计数 sha256(来源) 哈希键写入
  各自既有 0600 文件（不新增文件、发布清单仍64件、备份/
  预检仍十二路），重启恢复限流、旧文件（无 attempts 键）
  兼容加载、损坏具名拒绝、注册文件符号链接具名拒绝、
  写失败保留内存限流具名标记不放行，来源明文不落盘。
  app.py 504,033B `e22e22c6…` 两 payload 带
  attempts_durable/attempts_persistence_error 明标。
- 亲跑 verify 全量 1214/1214 exit=0（1210→1214，新增4项：
  注册限流重启恢复0600无明文/旧文件兼容/找回限流重启恢复
  0600无明文/损坏具名），登记后复跑仍全绿。
  verify.py 362,696B `cbc51248…`。
- 本地实起 PORT=8953 health200 sellable=0、login200。
- 边界：本地样本未部署，限流落盘不等于邮件投递/正式鉴权
  已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。邮件投递、正式鉴权、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 安全合规页正文多语言（2026-12-28，骨架缺口4第十面）

- 判定：缺口4此前九面正文已译真渲染，安全合规页正文仍只有
  中文，非中文用户看不懂一邮箱一账号、不养号、不接微信、违规
  梯队申诉人工复核、数据主权与第三方AI受限口径。本件译第十面。
- skeleton_i18n.py 179,412B `8f4b4f46…`（不新增文件、发布
  清单仍64件）：SAFETY_CATALOGUE 12语言×21键=252条真译文
  闭合（标题/横幅/正文/梯队标题三列/案件标题四列空态/表单
  三标签按钮/卡点句/数据标签未译注/回驾驶舱审计链接），横幅
  硬闸词 `sellable=0/charging=false` 各语言原文保留，
  `{persistence}/{blockers}` 占位闭合校验；未知语言具名回退
  英文。payload/preview 带 safety 目录，
  `page_bodies_translated` 十面闭合，i18n 闭合纳入 safety。
- app.py 504,969B `518dc4ee…`：`/cockpit/safety?lang=xx`
  真渲染对应语言正文+html lang+12语言切换链接，未知语言页上
  明标 `named_fallback_to_default_en` 不静默；表单 hidden
  ui_lang 保语言、POST 回页保语言；梯队/案件数据标签按原始
  代码显示未译明标；一邮箱一账号/不养号/不接微信/梯队申诉
  人工复核/管理员不看原始/第三方AI受限可审计可移除口径各
  语言同义不翻转，处置/封禁/申诉裁决/部署全部关死；i18n页
  显示252条与亲看链接。其余页面正文未译完
  `full_ui_copy_translated=False`，不冒充完整。
- 亲跑 verify 全量 1217/1217 exit=0（1214→1217，新增3项实
  请求：法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合与
  预览断言：252闭合/每语言21键非空/横幅硬闸词/中法登记
  文案）。本地实起 PORT=8955：health200 sellable=0、
  login200、未登录 safety 401 登录墙在。verify.py
  364,351B `5ca0e2e5…`。
- 边界：本地样本未部署，安全页译完不等于处置/封禁/申诉
  裁决已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。处置执行、正式鉴权、部署、生产回读、
  法律复核与首次收费等掌舵人放行。

## 两内部群页正文多语言（2026-12-28，骨架缺口4第十一面）

- 判定：缺口4此前十面正文已译真渲染，两内部群页正文仍只有
  中文，非中文用户看不懂日常/开发两群、掌舵人可见可发、两
  兄弟同在、矩阵社交 OFF_RESERVED 与内部群分开、非实时口径。
  本件译第十一面，不接实时、不开通矩阵社交。
- skeleton_i18n.py 193,078B `b38954ac…`（不新增文件、发布
  清单仍64件）：GROUPS_CATALOGUE 12语言×15键=180条真译文
  闭合，横幅硬闸词 `sellable=0/charging=false` 各语言原文
  保留，`{persistence}/{blockers}` 占位与 OFF_RESERVED 闭合
  校验；未知语言具名回退英文。payload/preview 带 groups
  目录，`page_bodies_translated` 十一面闭合，i18n 闭合纳入
  groups。
- app.py 506,322B `07d2ed05…`：`/cockpit/groups?lang=xx`
  真渲染对应语言正文+html lang+12语言切换链接（保 mode），
  未知语言页上明标 `named_fallback_to_default_en` 不静默；
  发消息表单 hidden ui_lang+mode，POST 回页保语言保模式
  （校验后重定向）；群名/用途/成员/消息原文数据标签未译
  明标；掌舵人可见可发/两兄弟同在/ERP仅内部/各AI记忆分开/
  角色用户指派/灵魂宣言无刚性提示/矩阵 OFF_RESERVED 分开/
  非实时口径各语言同义不翻转；i18n页显示180条与亲看链接。
  其余页面正文未译完 `full_ui_copy_translated=False`。
- 亲跑 verify 全量 1220/1220 exit=0（1217→1220，新增3项实
  请求：法语真渲染/未知具名回退/中文渲染；强化 i18n 闭合
  断言：180闭合/每语言15键非空/横幅硬闸词/中法发送文案）。
  本地实起 8956：health200、groups?lang=de 200。verify.py
  365,970B `b8bfcb63…`。
- 边界：本地样本未部署，群页译完不等于实时群聊/矩阵社交
  已接/上线，生产六闸仍0/6、`deploy_allowed`恒False，
  `sellable=0、charging=false、purchasable=false、price=null`，
  真数0/118未翻。实时接线、部署、生产回读、法律复核与
  首次收费等掌舵人放行。

## 对话队列主人绑定（2026-12-28，骨架缺口2）

- 判定：对话待处理队列此前无主人绑定，幂等键全局共享、取消
  只认 dialogue_id——多用户时同键会串到他人件、知道 id 就能
  取消他人私密待处理。本件不接引擎、不编答案，只补主人隔离。
- skeleton_input.py 24,460B `31801aff…`（不新增文件、发布
  清单仍64件）：enqueue/cancel 带 owner_id，行内只存
  owner_sha256 不存原始 id；幂等按主人隔离（同键不同主人各
  成一件不冲突不泄漏）；跨主人取消回 dialogue_not_found 不泄
  存在、待处理保留；旧无主行加载兼容、status 具名计数
  legacy_unowned_total、本地会话仍可取消（迁移路径）；新行
  owner_bound=True。
- app.py 506,519B `5ae9ec00…`：input-send/input-cancel 以
  会话用户为主人，底部输入页明标主人绑定口径。
- 亲跑 verify 全量 1223/1223 exit=0（1220→1223，新增3项：
  幂等按主人隔离无原始 id 落盘/跨主人取消不泄存在/主人取消
  成功旧行计数）。本地实起 PORT=8961：health200、login200。
  verify.py 367,043B `7372e7bf…`。
- 边界：本地样本未部署，主人绑定不等于对话引擎已接线/上线，
  answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。引擎真接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 对话队列待处理过期清扫（2026-12-28，骨架缺口2）

- 判定：对话待处理队列私密原文此前无保留期限，引擎未接线时
  待处理件可无限期存原文。本件不接引擎、不编答案，只补过期。
- skeleton_input.py 27,092B `64a97812…`（不新增文件、发布
  清单仍64件）：待处理TTL 7天，加载/入队/取消/状态时清扫
  过期件，状态转 expired 并清私密原文只留哈希墓碑，墓碑
  （取消+过期）有界1000件；清扫落盘写失败入队/取消回滚具名
  拒绝，状态清扫内存先清原文；过期件取消/同幂等键重发回
  duplicate expired 不复活原文；status 明标 expired_total/
  pending_ttl_seconds/expired_text_scrubbed。
- app.py 506,635B `42a66e43…`：底部输入页明标已过期数与
  7天自动过期清原文口径。
- 亲跑 verify 全量 1226/1226 exit=0（1223→1226，新增3项：
  过期清原文落盘未到期保留/过期取消同键重发不复活/未到期
  保留待处理）。本地实起 PORT=8963：health200、login200。
  verify.py 368,445B `69c674c9…`。
- 边界：本地样本未部署，过期清扫不等于对话引擎已接线/上线，
  answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。引擎真接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 核实观测账满淘汰陈旧行（2026-12-28，骨架缺口3）

- 判定：观测账满1000件后陈旧行永不淘汰，新核实观测永远
  记不进（observation_ledger_full），死行堵死活数据。本件
  不接生产数据源、不抓取，只补淘汰。
- skeleton_topbar.py 16,007B `42fc6cf1…`（不新增文件、发布
  清单仍64件）：账满时淘汰陈旧非最新行（最旧先），保每类
  最新一件供陈旧标龄显示；无可淘汰（全新鲜）仍具名拒绝
  observation_ledger_full 不静默丢鲜行；写失败回滚恢复被
  淘汰行；record 回 evicted_stale_total，status 明标
  max_rows/evict_stale_when_full/stale_total。
- app.py 506,732B `7b46fca5…`：顶栏观测账明标淘汰口径。
- 亲跑 verify 全量 1228/1228 exit=0（1226→1228，新增2项：
  账满淘汰陈旧保最新/全新鲜满具名拒绝）。本地实起
  PORT=8965：health200、login200。verify.py 370,000B
  `a47d7aba…`。
- 边界：本地样本未部署，淘汰不等于生产数据源已接/上线，
  production_connected 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。生产数据源、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 对话队列每主人配额（2026-12-28，骨架缺口2）

- 判定：对话待处理队列只有全局1000上限，单主人可填满
  全局队列饿死其他用户。本件不接引擎、不编答案，只补配额。
- skeleton_input.py 27,878B `3f79de73…`（不新增文件、发布
  清单仍64件）：每主人待处理上限100件，超额具名拒绝
  dialogue_owner_queue_full 带上限值；他人不受影响；取消
  转墓碑后释放主人名额；status 明标 max_pending_per_owner。
- app.py 506,810B `457b5aed…`：底部输入页明标每主人
  上限100件口径。
- 亲跑 verify 全量 1231/1231 exit=0（1228→1231，新增3项：
  主人配额具名拒绝/不饿死他人/取消释放名额）。本地实起
  PORT=8967：health200、login200。verify.py 371,272B
  `1218c138…`。
- 边界：本地样本未部署，配额不等于对话引擎已接线/上线，
  answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。引擎真接线、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

## 顶栏天气槽接核实观测账（2026-12-28，骨架缺口3）

- 判定：左栏徽标/右栏图表/中心星数三区已接各自观测槽，
  唯顶栏天气入账后 weather_value 恒空，天气槽没接线。
  本件补接线，不抓取、不编数、不接生产数据源。
- app.py 507,861B `c82290fb…`（不新增文件、发布清单仍
  64件）：顶栏 payload 带 observation_slot（weather），
  weather_value/weather_display/weather_fresh/来源/年龄
  只认入账核实观测；无入账具名空
  named_empty_no_weather_source，陈旧标年龄不冒充新鲜；
  顶栏页真渲染天气槽状态/值/来源/年龄。
- 亲跑 verify 全量 1234/1234 exit=0（新增3项：天气入账/
  顶栏槽接线值来源年龄/页面真渲染；强化顶栏闭合断言
  无入账具名空）。verify.py 373,040B `9a1a4a51…`。
  本地实起 PORT=8965：health200 sellable=0、login200。
- 边界：本地样本未部署，天气槽接线不等于生产天气源已接/
  上线，production_connected 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。生产数据源、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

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

## 对话队列主人待处理清单（2026-12-28，骨架缺口2）

- 判定：对话队列此前页上只有全局计数，用户看不到自己待处理
  件、取消端点无入口（须自己记 dialogue_id）。本件补主人
  清单，不接引擎、不编答案。
- skeleton_input.py 30,116B `07ff937e…`（不新增文件、发布
  清单仍64件）：list_own 只列本人 pending、只显元数据
  （意图/对象/登记/过期/原文长度/哈希前缀），私密原文永不
  回显；他人件与旧无主行不列、存在不泄漏，旧无主只具名
  计数；无效主人具名拒绝；列前清扫过期。
- app.py 510,356B `0db85803…`：底部输入页带「我的待处理
  N件」清单与逐件取消按钮（会话用户为主人），API payload
  带 dialogue_queue_own 同口径。
- 亲跑 verify 全量 1243/1243 exit=0（1240→1243，新增3项：
  清单隔离不回显原文/无效主人具名/取消后清单掉件）。
  verify.py 376,801B `daa38787…`。本地实起 PORT=8975：
  health200、login200。
- 边界：本地样本未部署，清单不等于对话引擎已接线/上线，
  answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。引擎真
  接线、部署、生产回读、法律复核与首次收费等掌舵人放行。

## 核实观测撤回（2026-12-28，骨架缺口3）

- 判定：核实观测账此前错观测入账后无撤回，槽位只能等新件
  覆盖或过期，错值在TTL内冒充新鲜。本件补撤回，不抓取、
  不接生产数据源。
- skeleton_topbar.py 19,939B `00bde66a…`（不新增文件、发布
  清单仍64件）：retract 带原因留墓碑不静默删，槽位回退上一
  件有效观测或具名空；未知/已撤回/无原因具名拒绝，写失败
  回滚；同幂等键重发回 retracted 不复活；旧文件无撤回字段
  兼容加载；status 带 retracted_total/active_total，槽位带
  observation_id；账满淘汰先清撤回行。
- app.py 511,367B `b3d307b4…`：POST
  /cockpit/skeleton/observation-retract + 顶栏页撤回表单与
  已撤回计数，审计只记种类/错误名。
- 亲跑 verify 全量 1246/1246 exit=0（1243→1246，新增3项：
  撤回回退落盘0600/具名拒绝同键不复活/端点具名）。本地实起
  PORT=8977：health200 sellable=0、login200。
  verify.py 378,782B `28ce42ee…`。
- 边界：本地样本未部署，撤回不等于生产数据源已接/上线，
  production_connected 恒 False，生产六闸仍0/6、
  deploy_allowed 恒 False，sellable=0、charging=false、
  purchasable=false、price=null，真数0/118未翻。生产数据源、
  部署、生产回读、法律复核与首次收费等掌舵人放行。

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

## 媒体页正文多语言（骨架缺口4第十三面，2026-12-28）
- 判定：缺口4此前十二面正文已译，媒体页正文仍只有中文，非中文用户看不懂地图本地标记不引外部瓦片、语音文本解析不开麦、通话OFF_RESERVED管理员同灰、钥匙用户层不进总线口径。本件译第十三面，不接生产媒体源、不开麦、不开通通话。
- skeleton_i18n.py 218,974B `39329734…`：MEDIA_CATALOGUE 12语言×15键=180条真译文闭合，横幅硬闸词原文保留，{state}/OFF_RESERVED闭合校验；未知具名回退英文。payload/preview带media目录，page_bodies_translated十三面闭合。
- app.py 515,606B `79276065…`：/cockpit/media?lang=xx真渲染+html lang+12语言切换，未知明标named_fallback_to_default_en；三表单hidden ui_lang、POST回页保语言；种类/条目数据标签未译明标；i18n页显示180条与亲看链接。不新增文件、发布清单仍64件。
- 亲跑verify 1257/1257 exit=0（1254→1257，新增3项：法语真渲染/未知具名回退/中文渲染；强化闭合断言），登记后复跑仍全绿。verify.py 384,341B `4e026c03…`。本地实起PORT=8985 health200 sellable=0、login200。
- 边界：本地样本未部署，媒体页译完不等于生产媒体源已接/通话开通/上线，full_ui_copy_translated=False，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 数据类型gap行实名同步（骨架缺口3，2026-12-28）
- 判定：数据类型19行中9行gap此前匿名gap_1..9，掌舵人看不出缺的是哪类数据、权威源是谁、哪行许可停门；登记册正本已有实名。本件只同步实名，不垫卡数、不接生产总线。
- app.py 518,102B `f3de15e0…`（不新增文件、发布清单仍64件）：9行gap照 second-brain `src/lib/data-category-registry-core.ts` 实名 ai_compute/sovereign_credit/wealth_migration/livability/happiness/freedom/military_spending/innovation_patents/cross_border_finance_debt，带seq/中文名/权威源/coverage/license_blocked，freedom带us_perspective标签；卡数恒0、灰显不可选。military_spending(SIPRI) chain blocked_at=license_blocked，blockers=[license_blocked, bridge_missing_gap_row]；其余8行bridge_missing_gap_row；桥接10行仍停bus_gw_production_not_connected。payload带registry_named_rows=19、anonymous_gap_rows=0、registry_source指针，chain_blocked动态计数10/8/1闭合19。数据类型页真渲染实名+权威源+coverage。
- 亲跑verify 1260/1260 exit=0（1257→1260，新增3项：gap实名闭合/许可停门具名/gap实名不可选；强化页渲染与链计数断言）。verify.py 385,600B `56025212…`。本地实起PORT=8987 health200 sellable=0、login200。
- 边界：本地样本未部署，实名同步不等于gap行已有数据源/桥接/供给，supply_ready_rows=0、三锁0/19、生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。补源/桥接/生产总线/部署/法律复核与首次收费等掌舵人放行。

- 2026-12-28 数据类型用户选择落盘（链尾 user_choice，骨架缺口3/会员判定）：此前 validate_selection 只校验不保存，用户按等级选的类型重启即丢。app.py 内 DataSelectionStore（不新增文件、发布清单仍64件）：环境 MEMBER_ADMIN_DATA_SELECTION_PATH 给路径则主人只存 sha256 哈希、0600原子落盘、重启恢复、损坏/符号链接具名拒绝、写失败回滚，无路径内存样本明标；保存按当前等级校验（超配额/gap/未知/重复具名拒绝），读取按当前等级复验，降档超配额具名 selection_over_current_quota 不静默截断、记录保留；POST /data-types/select 以会话用户为主人、等级取当前档，数据类型页明标 selection_store 状态，payload 带 selection_store。备份/预检十二路→十三路（+data_selection），漏一路具名拒绝。verify 1266/1266 exit=0（新增6项：落盘主人哈希重启恢复/降档具名不截断/保存具名拒绝/损坏符号链接/端点保存/页明标；强化预检十三路与备份十三路断言），本地实起 PORT=8981 health200 sellable=0、login200。边界：本地样本未部署，选择落盘不等于生产总线已接/供给就绪/上线，supply_ready恒False，生产六闸0/6，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

- 2026-12-28 知识教学权限防冒充（会员判定，骨架缺口3/5）：此前 teaching_payload 认请求参数 tier/selected，用户自报 ?tier=advanced&selected=education 即可冒充高级深选判定。app.py 526,195B `1025ccfc…`（不新增文件、发布清单仍64件）：档位只认会话用户 session_tier、选择只认已存 DataSelectionStore（无存档回样本选择明标 selection_source，超配额存档具名不放行），请求 tier/selected 具名忽略 request_tier_ignored/request_selected_ignored；教学页删档位下拉、明标 session_tier/selection_source。verify 1269/1269 exit=0（1266→1269，新增3项：自报高级被挡回 headline_only/会话档位胜请求/页无档位下拉），verify.py 389,039B `e82667ab…`，登记后复跑见下。本地实起 PORT=8991 health200 sellable=0、login200。边界：本地样本未部署，防冒充不等于教学开通/供给就绪/上线，栏目仍 OFF_RESERVED 管理员同灰、lit_cells=0，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。教学开通、生产总线、部署、法律复核与首次收费等掌舵人放行。

## 动态皮肤锁屏页正文多语言（骨架缺口4第十四面，2026-12-28）
- 判定：缺口4此前十三面正文已译，动态皮肤·锁屏页正文仍只有中文，非中文用户看不懂中心大脑永不换、玻璃/光/旋转/星点用户可调、锁屏可见每日解锁提醒、管理员超集同路口径。本件译第十四面，不接皮肤资产、不部署。
- skeleton_i18n.py 230,518B `1e1d8c6b…`：APPEARANCE_CATALOGUE 12语言×18键=216条真译文闭合，横幅硬闸词sellable=0/charging=false原文保留，{reminder}/{lock_state}占位闭合校验；未知具名回退英文。payload/preview带appearance目录，page_bodies_translated十四面闭合，_closure纳入media+appearance。
- app.py 527,359B `f5ebe5c1…`：appearance_page(q)真渲染/cockpit/appearance?lang=xx+html lang+12语言切换，未知明标named_fallback_to_default_en；preference/lock/unlock三表单hidden ui_lang、POST回页保语言（照media）；皮肤数据标签未译明标；i18n页显示216条与亲看链接。不新增文件、发布清单仍64件。
- 亲跑verify 1272/1272 exit=0（1269→1272，新增3项：法语真渲染/未知具名回退/中文渲染；强化闭合断言），登记后复跑见回报。verify.py 390,707B `42ae32ae…`。本地实起PORT=8993 health200 sellable=0、login200。
- 边界：本地样本未部署，锁屏页译完不等于皮肤资产已接/上线，full_ui_copy_translated=False，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 对话队列完成回写（骨架缺口2）
判定：队列此前能领取/释放/失败，唯独工人不能完成回写答案给主人，闭环断在最后一格。本件补队列契约，不接引擎、不编答案。
- skeleton_input.py 48,184B sha256 01ef480c…：complete_claim 凭领取令牌恰一次回写答案（有界8000字、坏答案/错令牌具名拒绝），完成即清私密问题原文只留哈希；list_own 只给主人列已完成答案，他人不泄存在；ack_completed 主人确认清答案只留哈希墓碑，未确认7天过期清答案；旧文件兼容、损坏具名、写失败回滚。
- app.py 528,739B 128fd254…：底部输入页「我的已完成」清单+确认清答案按钮，POST /cockpit/skeleton/input-ack 审计只记状态。
- verify.py 393,221B 4ca62582… 亲跑 1276/1276 exit=0（新增4项）；实起 PORT=8981 health200 login200。
边界：本地样本未部署，engine_wired恒False、完成契约不等于引擎已接线/上线，生产六闸0/6，sellable=0 charging=false purchasable=false price=null，真数0/118未翻。

## 2026-12-28 知识教学三维选择落盘（骨架缺口3/5）
判定：国家×年级×科目选择此前只在URL查询里，刷新/重登即丢，每次重选。本件补主人落盘，不开通栏目、不编课程。
- app.py 536,937B sha256 b9a8b9e8…（不新增文件、发布清单仍64件）：TeachingSelectionStore 主人只存sha256哈希、0600原子落盘、重启恢复、损坏/符号链接具名拒绝、写失败回滚，无路径内存样本明标；三维各须闭集内或空，未知国家/年级/科目具名拒绝不落盘。teaching_payload 无显式查询时恢复已存选择（teaching_selection_source=saved_teaching_selection），显式查询胜已存；POST /teaching/select 会话主人保存、HTML回页保语言；教学页加保存表单与来源/持久模式明标。档位/数据类型选择仍只认会话与已存选择，防冒充不变。
- persistence_backup.py 10,061B 8e95afce…、release_preflight.py 4,553B 9c44f2e4…：备份/预检十三路→十四路（+teaching_selection），漏一路具名拒绝。
- verify.py 396,546B da6618f9… 亲跑 1282/1282 exit=0（1276→1282，新增6项：落盘主人哈希0600/未知具名不落盘/损坏符号链接/payload恢复显式胜/端点保存/页明标；强化预检十四路与备份十四路断言）。本地实起 PORT=8995 health200 sellable=0、login200。
边界：本地样本未部署，保存选择不等于教学开通/供给就绪/上线，栏目仍OFF_RESERVED管理员同灰、lit_cells=0、supply_ready恒False，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。教学开通、生产总线、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 未验证注册过期清扫（骨架缺口6）
判定：未验证待处理注册此前永不过期，一邮箱一账号下邮箱被永久占位、密码哈希永久保留，过期重发还能复活。本件只补过期，不发邮件、不建正式账号。
- registration.py 18,459B sha256 c3cc1bc6…（不新增文件、发布清单仍64件）：PENDING_TTL_SECONDS=7天，加载/提交/清单/验证/重发前清扫过期未验证记录，删记录释放邮箱并清密码/令牌哈希；已验证待放行保留；写失败回滚具名 registration_expiry_write_failed_records_held；status/payload 明标 pending_ttl_seconds/expired_total。
- app.py 537,091B d07df2aa…：registration_payload 带 pending_ttl_seconds/expired_total。
- verify.py 398,540B dd5ccc21… 亲跑 1285/1285 exit=0（1282→1285，新增3项：过期释放邮箱清哈希已验证保留/过期重发不复活可重注册/status与payload明标；旧持久化夹具时间改现时）。本地实起 PORT=8997 health200 sellable=0、login200。
边界：本地样本未部署，过期清扫不等于邮件投递/正式鉴权已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 群消息分页（骨架缺口6）
判定：两内部群消息此前 payload/页全量返回，1000条上限下每次载入全部、无翻旧入口。本件补游标分页，不接实时、不开通矩阵社交。
- app.py 539,215B sha256 60504dca…（不新增文件、发布清单仍64件）：GroupMessageStore.messages_page 按行位 seq 游标，默认最新50条、limit 1-200、before=<seq> 翻旧，返回 message_count/returned_count/has_more_older/next_before，存储形状不变；坏 limit/before 具名 invalid_limit/invalid_before_cursor。groups_payload 与 /api/cockpit/groups?group=&limit=&before= 同口径，页明标共N条显最近M条与翻旧入口。
- verify.py 399,912B 935772e2… 亲跑 1289/1289 exit=0（1285→1289，新增4项：最新页游标/翻旧不重不漏/坏参数具名/API端点）。本地实起 PORT=8999 health200 sellable=0、login200。
边界：本地样本未部署，分页不等于实时群聊已接/上线，realtime恒False、矩阵OFF_RESERVED，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 我的会话清单+撤销其它会话（骨架缺口6）
判定：此前用户看不到自己有几处登录，退出只吊销当前一处，被盗会话只能等绝对/空闲过期。本件补清单与撤销，不接正式鉴权。
- session_guard.py 9,825B sha256 9b2a54fe…（不新增文件、发布清单仍64件）：list_own 只列本人、只显 sha256 哈希引用+登录/最近/过期时刻+当前标记，令牌永不回显；revoke_own 按引用逐处撤销，他人/未知同回 session_not_found 不泄存在，坏引用 invalid_session_ref；revoke_others 一键撤销除当前外全部、当前保留；snapshot/status 带 revoked_total/own_session_list/revoke_others。
- app.py 541,927B 1ea53a1b…：settings_payload 带 own_sessions，设置页「我的会话」卡逐处撤销按钮+一键踢其它（数据标签未译明标），POST /cockpit/settings/sessions/revoke 与 /revoke-others 会话主人操作、审计只记结果/计数不记引用令牌，HTML回页保语言。
- verify.py 402,027B 7e2f69b4… 亲跑 1296/1296 exit=0（1289→1296，新增7项：清单隔离不回显/撤销他人不泄/一键踢保当前/设置页卡/端点踢其它/当前存活/未知引用具名）。本地实起 PORT=9001 health200 sellable=0、login200。
边界：本地样本未部署，会话清单不等于正式鉴权已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次收费等掌舵人放行。

## 2026-12-28 安全案件撤回（骨架缺口6）
判定：安全案件误登记后此前无撤回，标题被永久占位、待复核清单只能堆不能清。本件只补撤回，不处置账号、不封禁、不裁决申诉。
- app.py 547,896B sha256 ebbc0874…（不新增文件、发布清单仍64件）：新案件带case_id/created_at，旧七键文件兼容加载；withdraw凭闭集原因（duplicate/mistaken/no_longer_needed/superseded）清标题原文只留sha256哈希墓碑+withdrawn_at，释放标题可重登记；已撤回/未知/坏原因具名拒绝不复活，写失败回滚原行；payload/page只列pending、带withdrawn_total与原因闭集，页加撤回表单（数据标签未译明标）；POST /cockpit/safety/cases/withdraw管理员同路，审计只记结果不记标题；预览已撤回具名safety_case_withdrawn。enforced/account_actioned/deployed恒False。
- verify.py 405,064B 5c1b904d… 亲跑 1300/1300 exit=0（1296→1300，新增4项：撤回墓碑落盘无标题0600/具名与标题释放/端点撤回预览具名/重登记与计数）。本地实起PORT=9003 health200 sellable=0、login200。
边界：本地样本未部署，撤回不等于处置/封禁/申诉裁决已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 两内部群消息本人撤回（骨架缺口6）
判定：群消息发错此前无撤回，原文永久留在群里。本件只补本人撤回，不接实时、不开通矩阵社交。
- app.py 553,785B sha256 f1013fd6…（不新增文件、发布清单仍64件）：withdraw只认发送者本人，他人具名group_message_not_own、已撤回具名group_message_withdrawn、未知具名group_message_not_found；撤回清原文只留text_sha256哈希墓碑+withdrawn_at，旧文件兼容加载、损坏具名、写失败回滚；同幂等键重发回duplicate+withdrawn不复活原文；payload带withdrawn_total，群页已撤回显占位、本人消息带撤回按钮，POST /cockpit/groups/{id}/messages/withdraw管理员同路保语言保模式，审计只记结果。
- verify.py 406,902B 27c390a8… 亲跑 1302/1302 exit=0（1300→1302，新增2项：本人撤回清原文墓碑落盘重启0600他人/已撤回具名同键不复活、端点撤回页占位原文不回显）。本地实起PORT=9005 health200 sellable=0、login200。
边界：本地样本未部署，撤回不等于实时群聊已接/上线，realtime恒False、矩阵社交OFF_RESERVED，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 隐私数据导出包本地生成（骨架缺口6）
判定：隐私同意/导出/删除申请已落盘，但导出此前只登记清单不生成包，用户拿不到自己的数据。本件只补本人本地包生成，不接生产导出、不执行删除。
- privacy.py 12,635B sha256 fdaa977e…（不新增文件、发布清单仍64件）：build_local_export_package 六段闭集（account/consent/data_type_selection/teaching_selection/group_messages_own/dialogue_queue_own）缺段多段具名拒绝，密钥类键名（password/token/byo_key/api_key/session 等及 _token/_password/_secret 后缀）入包具名拦截 privacy_export_secret_field_blocked，他人/未知同回 privacy_export_not_own 不回显目标不泄存在；content_sha256 为去该字段后整包规范 JSON 哈希可独立复算。
- app.py 560,663B sha256 81dfa721…：privacy_export_package 主人隔离（调用者非隐私店主人或具名他人/未知同拒），六段白名单组装本人账号样本字段/同意状态/数据类型选择（已存或样本明标 source）/教学三维/群消息本人条数与元数据（不带本人及他人原文）/对话队列本人元数据（答案原文剥离）；不含密码/令牌/BYO-Key/他人数据。POST /cockpit/privacy/export-package 真生成 JSON 附件下载，审计只记 path:ok/error 结果不记目标与包内容；隐私页加生成表单与明标、payload 带 export_package/true_numbers/production_gates。页面与包明标 local_sample、production_export=False、sellable=0、charging=false、purchasable=false、price=null、真数0/118、生产六闸0/6。
- verify.py 411,837B sha256 2b00ab38… 亲跑 1307/1307 exit=0（1302→1307，新增5项：本人生成六段闭合哈希复算无密钥无原文/他人未知具名同拒不泄/端点下载审计只记结果/端点他人拒绝两体 identical/页与 payload 明标）。本地实起 PORT=9007 health200 sellable=0、login200、登录302、隐私页200、导出包端点200附件六段齐。
边界：本地样本未部署，本地包不等于生产导出已接/上线，production_export恒False、删除仍只登记待身份与法律复核，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产导出、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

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
判定：数据类型选择已落盘、教学权限已认已存选择，唯会员详情页/API 仍只显 SAMPLE_SELECTIONS 旧样本，用户保存后管理员看不到链尾结果。本件只补管理员可视化接线，不接生产总线、不冒充供给。
- app.py 570,902B sha256 795fd43c…（不新增文件、发布清单仍64件）：user_selection_view 按用户行 user_id+tier 读 DataSelectionStore，已存胜样本（source=saved_selection、带 tier_at_save/persistence_mode），无存档回样本明标 sample_selection，降档超配额具名 saved_selection_over_quota_named+selection_over_current_quota 不静默截断、记录保留；supply_ready恒False。detail_page 行标签随来源变（已存选择/已存·超当前配额具名/样本）并明标 source/supply_ready/error；GET /api/users/{id} 带 data_selection 同口径。
- verify.py 419,322B sha256 b97207b4… 亲跑 1324/1324 exit=0（1319→1324，新增5项：保存端点/详情页显已存非样本/API已存/样本明标/超配额具名不截断）。本地实起 PORT=9013 health200 sellable=0、login200。
边界：本地样本未部署，详情接已存不等于生产总线已接/供给就绪/上线，supply_ready恒False，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产总线、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 管理员审计日志筛选+分页+JSON API（骨架缺口6）
判定：审计页此前全量渲染全部记录、无事件/操作者筛选、无分页、无 JSON 同数据，长链不可查。本件只补管理员可视化查询面，不改哈希链、不接生产。
- app.py 574,209B sha256 1b5552ed…（不新增文件、发布清单仍64件）：audit_list_data 页/API 同口径，event/actor 精确筛选，limit 默认200（1-1000）/offset>=0 分页最新在前，返回 total/filtered_total/returned_count/has_more/next_offset 不静默截断，坏参数具名 invalid_audit_pagination/invalid_audit_filter 回400。审计页加筛选表单与共N·筛选后M·本页K·offset 明标和下一页链接（保筛选）；GET /api/audit 管理员专属 JSON（未登录401），带 durable/head_hash/chain_verified_on_load 与 sellable=0/charging=false。
- verify.py 420,436B sha256 0e89f854… 亲跑 1329/1329 exit=0（1324→1329，新增5项：API分页最新在前闭合/事件精确筛选/坏分页具名400/页筛选表单计数/API登录墙），登记后复跑仍全绿。本地实起 PORT=9015 health200 sellable=0、login200。
边界：本地样本未部署，审计查询面不等于生产审计已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产回读、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 管理员审计链即时复验（骨架缺口6）
判定：审计哈希链此前只在加载时验（chain_verified_on_load 恒 True），启动后内存/落盘文件被篡改无即时复验，管理员页看不出链已断。本件只补只读复验，不改链、不接生产。
- audit_chain.py 7,293B sha256 b1ee7857…：verify_now() 全链重算 seq/prev_hash/ts/hash，落盘时另重读文件要求与内存逐件一致（file_matches_memory），篡改具名 audit_chain_hash_mismatch/audit_chain_file_memory_mismatch 等不抛错隐藏；app.py 574,490B 1f1a4165… 审计页/API 带 chain_verify_now 明标 verified/checked/error（不新增文件、发布清单仍64件）。
- verify.py 422,049B 36e8e4ff… 亲跑 1334/1334 exit=0（1329→1334，新增5项：API干净链复验/页明标/落盘文件内存一致0600/内存篡改具名/落盘篡改具名），登记后复跑仍全绿。本地实起 PORT=9021 health200 sellable=0、login200。
边界：本地样本未部署，即时复验不等于生产审计已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。生产回读、正式鉴权、部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 会员购买预览防冒充（会员判定，骨架缺口6）
判定：购买预览此前认请求参数 from 为起始档，用户自报 ?from=free 即可冒充免费档算差价，判定不在会员系统。本件只补防冒充，不改档不收费。
- app.py 574,840B sha256 127e8277…（不新增文件、发布清单仍64件）：membership_shop_payload 起始档只认会话用户 session_tier，请求自报 from 具名忽略（request_from_ignored），目标档 to 只是预览选择；购买页删起始档下拉、明标 session_tier/request_from_ignored，页/API 路由传会话用户。applied恒False、结账仍403关死。
- verify.py 423,048B bb5a4536… 亲跑 1337/1337 exit=0（1334→1337，新增3项：会话档胜请求自报/无会话回free具名/页无起始档下拉明标会话档；强化旧预览断言为会话档差价）。本地实起 PORT=9023 health200 sellable=0、login200。
边界：本地样本未部署，防冒充不等于购买开通/收费/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。部署、法律复核与首次收费等掌舵人放行。

## 2026-12-28 个人中心设置按主人隔离（骨架缺口6）
判定：个人中心此前恒显管理员样本（boss 邮箱/高级档/管理员存储），语言/称呼/BYO 配置态全局一份，任一用户改设置串到他人。本件只补主人隔离，不接正式鉴权。
- app.py 576,558B sha256 a12655f5…（不新增文件、发布清单仍64件）：USER_SETTINGS 按 user_id 隔离，SETTINGS 保留管理员样本条目别名（偏好落盘只存管理员样本）；settings_payload 只显会话本人行（邮箱/角色/档位/存储），未知用户具名 settings_user_not_found 不回退管理员冒充，页同具名不崩；update_settings/configure_byo_key 带 user_id，路由传会话用户，BYO 钥匙值仍只校验即丢弃不存不回显。
- verify.py 424,238B 834f99d2… 亲跑 1341/1341 exit=0（1337→1341，新增4项：显本人行非管理员样本/设置更新隔离/BYO 配置态隔离/未知用户具名）。本地实起 PORT=9031 health200 sellable=0、login200。
边界：本地样本未部署，隔离不等于正式鉴权已接/上线，生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、purchasable=false、price=null，真数0/118未翻。正式鉴权、部署、生产回读、法律复核与首次收费等掌舵人放行。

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

## 隐私导出包补本人会话段（2026-12-28，骨架缺口6）

判定：隐私本地删除已含本人全部会话，导出包却只有六段、拿不到
自己会话元数据，导出/删除口径不对齐。本件补第七段，不接生产导出。

- `privacy.py` 15,350B `41e8d9c8…`：EXPORT_PACKAGE_SECTIONS 六段→
  七段（+sessions_own），缺/多段具名拒绝不变，密钥类键拦截不变。
- `app.py` 581,281B `064afd64…`：privacy_export_sections 组装本人
  会话段，只 ref 哈希引用前16+created/last_seen/expires，
  tokens_echoed=False、带 persistence_mode；他人会话不入、令牌
  原文永不入包；隐私页明标本人七段元数据。不新增文件、发布清单64件。
- 亲跑 `verify.py` 432,566B `37b2c421…` **1356/1356 exit=0**
  （1354→1356，新增2项：本人会话哈希引用入包他人/令牌不入/
  七段闭合、撤销后不再列出；强化页七段明标断言），登记后复跑全绿。
  本地实起 PORT=9061：health200 sellable=0、login200。
- 边界：本地样本未部署，七段包不等于生产导出已接，
  production_export恒False，生产六闸0/6、deploy_allowed恒False，
  sellable=0、charging=false、purchasable=false、price=null，
  真数0/118未翻。
- 2026-12-28 公开页待处理清单隐私（骨架缺口6）：/register、/forgot、/verify-email 三公开页此前全量渲染待处理邮箱，任何人可枚举谁注册/找回/待验证，与 enumeration_safe 口径相悖。本件 payload 默认不带 pending（pending=[]、总数None、pending_list_admin_only具名），公开页只显具名标记不显邮箱不显计数；管理员驾驶舱页/API include_pending=True 保留全量。app.py 582,757B sha256 0bd7aa67…，verify.py 434,027B 7034222e…，亲跑 1362/1362 exit=0（新增6项：公开payload藏身份/管理员保留/三公开页不泄邮箱/管理员页仍列），实起 PORT=9061 health200、login200、/register 具名标记在。边界：本地样本未部署，生产六闸0/6、deploy_allowed恒False、sellable=0、charging=false、purchasable=false、price=null、真数0/118未翻。

## 2026-12-28 21面草稿登记统一撤回（骨架缺口6）
判定：21面草稿登记已统一落盘，但误登记无撤回——标题被各面
duplicate 检查永久占位、清单只能堆不能清。本件一件统一补齐，
不逐面刷件、不接生产、不冒充已执行。
- app.py 585,366B sha256 d1a4e5ff…（不新增文件、发布清单仍64件）：
  DraftCollectionsStore.withdraw 按 title/name 精确匹配一件移除，
  未知集合 draft_collection_unknown、空身份 draft_identity_required、
  未找到 draft_not_found、多件同名 draft_identity_ambiguous 具名
  拒绝不误删；撤回落盘0600、写失败回滚原行具名
  draft_collections_write_failed，标题释放可重登记。
  POST /cockpit/drafts/withdraw 管理员专属（未登录401），
  审计只记集合与结果不记标题。
- verify.py 436,506B 3d92f8a2… 亲跑 1368/1368 exit=0（1362→1368，
  新增6项：撤回释放标题/具名拒绝不误删/同名歧义具名/落盘重启
  0600/端点登录墙/端点管理员撤回后预览具名不存在）。
  本地实起 PORT=9063 health200 sellable=0、login200。
边界：本地样本未部署，撤回不等于各面生产接线/执行/上线，
生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 隐私本地删除补漏待处理注册/找回记录（骨架缺口6）
判定：隐私本地删除此前删选择/对话/群原文/个人设置/本人会话，
但本人邮箱的待处理注册（密码+验证令牌哈希）与待处理找回
（令牌哈希）删后仍留，删除不闭合。本件只补漏删，不接生产删除。
- registration.py 19,557B sha256 76010724…、password_reset.py
  13,277B 83336855…：各加 purge_email 按规范邮箱删待处理记录
  连哈希一并清、落盘0600、写失败回滚具名、坏邮箱具名
  invalid_email、他人记录保留；来源键限流计数非个人记录不删。
- app.py 585,809B 13c0d6b8…（不新增文件、发布清单仍64件）：
  privacy_delete_execute 接入 registration_pending/
  password_reset_pending 两路，counts 带
  registration_pending_removed/password_reset_pending_removed，
  任一路失败整件具名 partial 不冒充删完；隐私页明标含本人
  邮箱待处理注册/找回记录。
- verify.py 439,054B dc9b808e… 亲跑 1370/1370 exit=0
  （1368→1370，新增2项：注册/找回 purge 落盘重启0600他人保留
  坏邮箱具名；强化删除断言找回 removed=1、注册 removed=0、
  本人找回清掉他人待处理保留）。本地实起 PORT=9065
  health200 sellable=0、login200。
边界：本地样本未部署，补漏删不等于生产删除已接/上线，
production_deleted恒False，生产六闸0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。生产删除、正式鉴权、部署、法律复核与首次收费
等掌舵人放行。

## 2026-12-28 隐私按主人隔离（骨架缺口6）
判定：隐私此前只有管理员一份同意/导出/删除登记，payload恒显
管理员样本，普通用户无自己的隐私面；且非管理员导出若放行会带
管理员群消息元数据。本件只补按主人隔离，不接生产导出/删除。
- app.py 588,097B sha256 1829a901…（不新增文件、发布清单仍64件）：
  privacy_store_for 每位已知用户一份自己的 PrivacyStore，管理员
  仍用 PRIVACY_STORE 兼容旧落盘；给 MEMBER_ADMIN_PRIVACY_PATH
  时非管理员落同目录主人哈希派生文件0600，无路径内存样本明标；
  未知用户 privacy_user_not_found 具名不回退管理员。privacy
  payload/profile/page/导出包/本地删除/同意导出删除端点全按会话
  主人取店；非管理员导出群段具名空（sender None、total 0）不带
  管理员元数据，本地删除非管理员不 purge 管理员群原文。
  HTTP 登录仍管理员样本，正式鉴权未接。
- verify.py 441,536B b27168a9… 亲跑 1374/1374 exit=0
  （1370→1374，新增4项：同意按主人隔离/非管理员本人导出包
  群段空/未知具名不回退/派生文件落盘重启0600哈希文件名；
  强化旧断言：他人本人导出放行、具名要他人/未知同拒）。
  本地实起 PORT=9067 health200 sellable=0、login200。
边界：本地样本未部署，按主人隔离不等于生产导出/删除/正式鉴权
已接/上线，production_export/production_deleted恒False，生产
六闸0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员详情知识教学三维已存选择（骨架缺口6）
判定：知识教学国家×年级×科目选择已按主人落盘、教学权限已认
已存选择，会员详情此前只显数据类型已存选择，管理员看不到
教学链尾选择。本件只补管理员可视化接线，不开通栏目、不编课程。
- app.py 590,011B sha256 03b23c42…（不新增文件、发布清单仍64件）：
  user_teaching_view 按 user_id 读 TeachingSelectionStore，已存显
  国家名/年级标签/科目与 source=saved_teaching_selection、complete
  三维齐全标记、persistence_mode、state=OFF_RESERVED、
  supply_ready=False、lit_cells=0；无已存具名空
  named_empty_no_saved_teaching_selection 不编样本。详情页加
  「知识教学三维选择」行，GET /api/users/{id} 带 teaching_selection
  同口径。
- verify.py 443,581B c3137f13… 亲跑 1379/1379 exit=0
  （1374→1379，新增5项：详情页显已存三维/API已存完整/无已存
  具名空不编样本/部分选择页显/API部分complete=False）。
  本地实起 PORT=9069 health200 sellable=0、login200。
边界：本地样本未部署，详情显已存不等于教学开通/供给就绪/上线，
栏目仍OFF_RESERVED管理员同灰、lit_cells=0，生产六闸0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员用户列表 CSV 导出（骨架缺口6）
判定：会员用户列表此前只有分页页/JSON，管理员无整表导出，
筛选后逐页抄。本件只补本地样本导出，不接生产实时数据、
不改档不收费。
- app.py 592,674B sha256 357335be…（不新增文件、发布清单仍64件）：
  users_list_data(export_all=True) 筛选/排序与列表同口径导出
  筛选后全部行不分页截断；GET /users/export.csv 管理员专属
  未登录401、坏参数具名400、附件 users-sample.csv、审计
  export_user_list_csv 只记 filtered_total；列闭集含
  sample_data/deployed/sellable/charging 明标，不含密码/令牌；
  公式注入单元格（= + - @ 开头）加引号前缀；列表页导出链接
  保 q/tier/status/sort 筛选。
- verify.py 444,858B 0527b1ac… 亲跑 1385/1385 exit=0
  （1379→1385，新增6项：登录墙/筛选后全部5行+明标无密码令牌/
  tier筛选/坏sort具名/公式注入前缀/页链接保筛选）。
  本地实起 PORT=9071 health200 sellable=0、login200。
边界：本地样本未部署，CSV导出不等于生产实时用户数据已接/上线，
生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员存储配额占比与临界状态（骨架缺口6）
判定：会员列表/详情此前只有存储用量与配额原始字节，管理员
看不出谁接近、达到或超过配额。本件只补只读派生视图，
不改档、不收费、不接生产实时数据。
- app.py 596,666B sha256 9831d97a…（不新增文件、发布清单仍64件）：
  storage_utilization 派生 percent/remaining/state，状态闭集
  ok/near_quota（>=80%）/at_quota/over_quota/unlimited，
  无效用量/配额具名 invalid_usage/invalid_quota 不除零不编数；
  users_list_data 每行带 storage_utilization，storage_summary
  按筛选后全部行汇总已用/有限配额/不限/近满超/无效人数，
  分页不截断汇总；列表页显占比+状态与近/满/超统计，详情页
  加存储配额占比行，详情 API 带 storage_utilization，CSV
  加 storage_percent/storage_state/storage_remaining_bytes 三列。
- verify.py 446,789B 9f6276ab… 亲跑 1391/1391 exit=0
  （1385→1391，新增6项：状态闭集/不限与无效具名/API汇总与行/
  列表页占比状态/详情API不限/CSV三列）。本地实起 PORT=9073
  health200、login200。
边界：本地样本未部署，占比状态不等于生产实时用量已接/上线，
生产六闸0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-28 会员详情隐私状态可视化（骨架缺口6）
判定：隐私同意/导出/删除登记已按主人隔离，管理员会员详情此前
只显数据类型/教学选择/存储，看不到该用户同意状态与待处理
导出/删除登记。本件只补管理员元数据可视化，不读原始数据、
不接生产导出/删除。
- app.py 598,731B sha256 1a3f8dca…（不新增文件、发布清单仍64件）：
  user_privacy_view 按 user_id 读本人 PrivacyStore，只给
  aggregate_consent/consent_updated_at/export_requests_total/
  export_request_states/delete_request_state/persistence_mode，
  admin_reads_raw_data=False、production_export=False、
  production_deleted=False；未知用户 privacy_user_not_found
  具名不回退管理员。详情页加「隐私状态（同意/导出/删除登记）」
  行，GET /api/users/{id} 带 privacy_status 同口径。
- verify.py 449,045B 0f751ea8… 亲跑 1395/1395 exit=0
  （1391→1395，新增4项：API隐私元数据/详情页隐私行/他人默认
  同意关隔离/未知用户具名）。本地实起 PORT=9075
  health200 sellable=0、login200。
边界：本地样本未部署，隐私状态可视化不等于生产导出/删除/
正式鉴权已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

会员期限/违规可视化（2026-12-28，骨架缺口6）：行内
expires_at/violations 此前列表/详情/CSV 全不显，管理员看不出
谁已过期/临期/有违规。membership_term_view 只读派生状态闭集
not_opened/no_expiry_recorded/active/expiring_soon（30天）/
expired/invalid_expiry，violations clean/has_violations/
invalid_violations，无到期记录具名不编日期、坏值具名不隐藏、
auto_renew恒False。列表行+term_summary（按筛选后全部行汇总）、
详情页/API membership_term、CSV expires_at/term_state/
days_remaining/violations/violations_state 五列同口径。
verify 1401/1401（新增6项），本地实起 PORT=9075
health200 sellable=0、login200。
边界：本地样本未部署，期限可视化不等于生产实时期限/续费/
正式鉴权已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-28 会员详情登录安全状态可视化（骨架缺口6）
判定：会话已按主人隔离可逐处撤销，但管理员会员详情看不到
该用户几处登录/最近活动。本件只补管理员元数据可视化，
不接正式鉴权、不改会话。
- app.py 604,350B sha256 b63f8445…（不新增文件、发布清单仍64件）：
  user_login_security_view 只给 active_sessions/
  latest_session_created/latest_last_seen/earliest_expires，
  tokens_echoed=False、refs_echoed=False，令牌与哈希引用永不
  在详情回显；锁定按(来源,邮箱)哈希键不可按用户枚举，
  lockout_per_user 具名 not_enumerable 不编数；
  formal_auth_connected=False。详情页加「登录安全状态」行，
  GET /api/users/{id} 带 login_security 同口径。
- verify.py 452,905B 603a0d40… 亲跑 1404/1404 exit=0
  （1401→1404，新增3项：API登录安全元数据且令牌不入响应/
  详情页行/无会话具名空与锁定不可枚举）。本地实起 PORT=9077
  health200 sellable=0、login200。
边界：本地样本未部署，登录安全可视化不等于正式鉴权已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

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

## 2026-12-29 管理员审计 CSV 导出（骨架缺口6）
判定：审计面有筛选/分页/JSON 但无导出，链复核只能逐页抄。
本件只补本地样本导出，不接生产审计。
- app.py 639,527B sha256 489e06ee…（不新增文件、发布清单
  仍64件）：GET /audit/export.csv 管理员专属未登录401，
  event/actor/since/until 筛选与页/API同口径、坏范围具名400，
  导出筛选后全部行不被分页截断；列闭集含 seq/ts/time_cst/
  event/detail/actor/prev_hash/hash 全量链哈希可离线复验，
  sample_data/deployed/sellable/charging 明标，公式注入前缀；
  审计页导出链接保筛选，导出本身入审计且详情脱敏只留键名。
- verify.py 476,987B sha256 0eb81f3a… 亲跑 1481/1481 exit=0
  （1475→1481，新增6项：登录墙/筛选全量链列/公式注入/
  坏范围具名/页链接保筛选/导出入审计脱敏）。本地实起
  PORT=9103 health200 sellable=0、login200。
边界：本地样本未部署，导出不等于生产审计已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群消息回复引用（骨架缺口6）
判定：两内部群有发/编辑/置顶/撤回/搜索，但无回复引用，
协同对不上哪条。本件只补本地样本回复，不接实时。
- app.py 643,922B sha256 9a990d98…（不新增文件、发布清单
  仍64件）：post 带 reply_to_message_id，同群目标校验，
  未知/跨群具名 reply_target_not_found、已撤回具名
  reply_target_withdrawn、坏id具名 invalid_reply_to_message_id；
  幂等同键须同目标否则具名冲突；payload/搜索/置顶同口径
  reply_to 实时解析（available显发送者+80字预览、withdrawn
  只显状态原文永不泄、not_found具名）；群页引用行+逐条
  回复表单，审计只记结果不记正文；落盘0600旧文件兼容。
- verify.py 480,553B sha256 8cd2a8cc… 亲跑 1492/1492 exit=0
  （1481→1492，新增11项：登录墙/回复发帖/引用解析/幂等
  duplicate/幂等目标冲突/具名拒绝含跨群/页引用与表单/
  审计脱敏/目标撤回不泄/回复已撤回具名/落盘重启0600）。
  本地实起 PORT=9105 health200 sellable=0、login200。
边界：本地样本未部署，回复不等于实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群消息反应（骨架缺口6）
判定：两内部群有发/编辑/置顶/撤回/搜索/回复，但无轻量确认，
看到只能再发一条。本件只补本地样本反应，不接实时。
- app.py 650,276B sha256 e68ba2ce…（不新增文件、发布清单
  仍64件）：闭集四表情👍/❤️/🎉/👀，POST
  /cockpit/groups/{id}/messages/react 管理员专属未登录401，
  本人再点切换取消只动自己、他人保留，空集删键存形最小；
  闭集外/未知/坏id/未知群具名拒绝，已撤回具名拒绝且撤回/
  purge清反应不复活；payload带reactions与reaction_options，
  群页逐条四按钮+计数，审计只记结果不记正文，落盘0600
  旧文件兼容、损坏反应形具名corrupt。
- verify.py 483,543B sha256 ffc34d45… 亲跑 1502/1502 exit=0
  （1492→1502，新增10项：登录墙/切换开/payload计数/第二人/
  切换关只动自己/具名拒绝/页按钮计数/审计脱敏/撤回拒绝
  清除/落盘重启0600）。本地实起 PORT=9107 health200
  sellable=0、login200。
边界：本地样本未部署，反应不等于实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群未读/已读游标（骨架缺口6）
判定：两内部群有发/编辑/置顶/撤回/搜索/回复/反应，但无
每成员已读状态，谁读到哪、还剩几条未读看不见。本件只补
本地样本已读游标，不接实时。
- app.py 656,104B sha256 7050a8ac…（不新增文件、发布清单
  仍64件）：每群每成员 read_up_to_seq 游标，payload
  read_state 带 unread_count（本人消息不算本人未读、已撤回
  不计未读但占 seq 保游标稳定）；POST /cockpit/groups/{id}/read
  管理员专属未登录401，默认标到最新、可带 up_to_seq，
  坏游标/倒退/非成员/未知群具名拒绝，重复标 unchanged；
  群页未读行+全部标为已读按钮，审计只记结果不记正文；
  落盘升 version2 read_state 0600 写失败回滚，旧 version1
  文件兼容加载游标默认0。
- verify.py 485,901B sha256 70c0cb55… 亲跑 1511/1511 exit=0
  （1502→1511，新增9项：未读计数/登录墙/标已读清零/
  payload零/具名拒绝/页未读按钮/审计脱敏/落盘重启0600/
  v1文件兼容）。本地实起 PORT=9109 health200 sellable=0、
  login200。
边界：本地样本未部署，已读游标不等于实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 左栏徽标接两内部群本地未读（骨架缺口3/6）
判定：两内部群已有每成员已读游标真数，但左栏收藏记忆类
（internal_groups 面所在大类）徽标仍具名空，真数与骨架
徽标没接线。本件只补本地样本接线，不接生产徽标源、不冒充实时。
- app.py 657,770B sha256 f906c287…（不新增文件、发布清单
  仍64件）：groups_unread_badge 按掌舵人汇总日常+开发两群
  unread_count（本人/已撤回不计，与群页同口径），
  source=local_group_read_state、sample_data=True、
  production_connected=False、realtime=False、
  badge_invented=False；左栏 payload 收藏记忆类 badge=未读
  总数、badge_state=local_sample_group_unread，其余五大类
  无核实来源仍具名空 None；左栏页显徽标总数与两群分项。
- verify.py 487,772B sha256 fd1205ef… 亲跑 1516/1516 exit=0
  （1511→1516，新增5项：本地来源明标/新群消息徽标+1且
  其余大类仍空/本人消息不算未读/页显徽标/标已读清零；
  旧左栏闭合断言同步新口径）。本地实起 PORT=9111
  health200 sellable=0、login200。
边界：本地样本未部署，徽标接线不等于生产徽标源已接/实时/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单人工确认步（骨架缺口6）
判定：ERP半自动三档每档 human_confirm，但此前只有拟单/
预览/执行关死，确认步缺失工单永远停 draft，半自动链断在
确认前；编号按件数生成，撤回后复用旧号审计引用混淆。
本件只补本地样本确认登记，不执行、不全自动、不接实时。
- app.py 664,927B sha256 2a8c49b1…（不新增文件、发布清单
  仍64件）：POST /cockpit/erp/confirm 管理员专属未登录401，
  draft→confirmed 落盘（草稿店 update_record 原地更新0600
  写失败回滚、未知/多件具名），human_confirmed/confirmed_by/
  confirmed_at 登记，executed/applied/full_auto 恒 False，
  确认后执行仍403 erp_not_deployed；重复确认
  erp_ticket_already_confirmed、未知404、坏状态具名；
  payload ticket_summary 草稿/已确认/已执行0，ERP页逐件
  人工确认按钮+汇总，审计只记编号与结果不记标题；编号改
  落盘高水位计数器（counters 旧文件兼容、floor兜现存最大），
  撤回不复用旧号。
- verify.py 491,079B sha256 353430ce… 亲跑 1527/1527 exit=0
  （1516→1527，新增11项：登录墙/确认不执行/汇总/确认后
  执行仍关死/重复具名/未知404/页按钮汇总/审计脱敏/落盘
  重启0600/草稿更新具名拒绝/撤回编号不复用）。本地实起
  PORT=9113 health200 sellable=0、login200。
边界：本地样本未部署，确认不等于执行/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单取消步（骨架缺口6）
判定：ERP工单确认后误单无取消路，只能靠草稿撤回删记录，
生命周期断且审计引用丢。本件只补本地样本取消登记，
不执行、不全自动、不接实时。
- app.py 668,050B sha256 465a646b…（不新增文件、发布清单
  仍64件）：POST /cockpit/erp/cancel 管理员专属未登录401，
  draft/confirmed→cancelled 落盘0600写失败回滚，取消原因
  闭集 mistaken/duplicate/no_longer_needed/superseded，
  cancelled_by/at 登记，executed/applied/full_auto 恒 False，
  执行仍403关死；重复取消/未知404/坏原因/坏状态具名，
  确认已取消具名拒绝；ticket_summary 加 cancelled 计数，
  ERP页逐件取消按钮+汇总，审计只记编号与结果不记标题；
  取消后同标题可重新拟单新编号，旧单留痕不复活。
- verify.py 493,920B sha256 340f66e1… 亲跑 1538/1538 exit=0
  （1527→1538，新增11项：登录墙/确认后取消不执行/汇总/
  重复具名/确认已取消具名/未知404/坏原因具名/取消后重拟
  新编号/页按钮汇总/审计脱敏/落盘重启0600）。本地实起
  PORT=9115 health200 sellable=0、login200。
边界：本地样本未部署，取消不等于执行/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单草稿编辑（骨架缺口6）
判定：ERP草稿拟错部门/优先级/档位此前只能撤回删记录重拟，
编号与审计引用断。本件只补本地样本草稿原地编辑，
不执行、不全自动、不接实时。
- app.py 672,258B sha256 4abbab76…（不新增文件、发布清单
  仍64件）：POST /cockpit/erp/edit 管理员专属未登录401，
  仅 draft 可编辑标题/部门/优先级/档位/实时分级，落盘0600
  写失败回滚，edited_by/at/edit_count 登记，executed/applied/
  full_auto 恒 False 执行仍403；confirmed/cancelled
  erp_ticket_state_not_editable、未知404、坏值/重名/无变更
  具名拒绝，ERP页草稿逐件编辑表单，审计只记编号与结果
  不记标题。
- verify.py 496,682B sha256 2d59b6d6… 亲跑 1548/1548 exit=0
  （1538→1548，新增10项：登录墙/原地编辑不执行/无变更具名/
  坏值具名/重名具名/未知404/页表单/审计脱敏/已确认具名拒绝/
  落盘重启0600）。本地实起 PORT=9117 health200 sellable=0、
  login200。
边界：本地样本未部署，编辑不等于执行/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单指派负责人（骨架缺口6）
判定：ERP工单有拟单/人工确认/取消/草稿编辑，但无负责人，
谁接单、谁还没派看不见，半自动链缺责任人一环。本件只补
本地样本指派登记，不执行、不全自动、不接实时。
- app.py 675,962B sha256 bca9b00c…（不新增文件、发布清单
  仍64件）：POST /cockpit/erp/assign 管理员专属未登录401，
  负责人闭集掌舵人/DeepRhys/六弟，draft/confirmed 可指派/
  改派/取消指派落盘0600写失败回滚，assigned_by/at 登记，
  executed/applied/full_auto 恒 False 执行仍403；未知404、
  闭集外 unknown_erp_assignee、无变更
  erp_ticket_assign_no_change、已取消
  erp_ticket_state_not_assignable 具名拒绝不复活；新工单
  assignee=None 明标未指派，payload assignees 闭集+
  ticket_summary assigned/unassigned 计数，ERP页负责人列+
  逐件指派表单+汇总，审计只记编号与结果不记标题。
- verify.py 499,692B sha256 73ac4294… 亲跑 1561/1561 exit=0
  （1548→1561，新增13项：未指派明标/登录墙/指派不执行/
  汇总/无变更具名/闭集外具名/已确认改派/取消指派/未知404/
  已取消具名拒绝/页表单负责人列/审计脱敏/落盘重启0600）。
  本地实起 PORT=9119 health200 sellable=0、login200。
边界：本地样本未部署，指派不等于执行/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 教育P0许可路线纠正（骨架缺口3/6）
判定：UNICEF逐数据集许可核已判定不过（6/6流CC BY-NC、
内部only，商业路线改World Bank CC BY 4.0 + UIS直采
CC BY-SA，见accept-liudi035），但教育P0面仍把UNICEF
列为无许可标签的普通深挖源、预览路线仍三源并列，
照面施工会把NC数据带进商业供给。本件只补本地样本
许可路线纠正，不采集、不点亮教学格、不开卖。
- app.py 677,679B sha256 95fe970f…（不新增文件、发布清单
  仍64件）：EDU_P0_SOURCES逐源加licence_state/
  commercial_use/route_role，UNICEF明标
  cc_by_nc_internal_only_6_of_6_streams、commercial_use
  恒False、internal_reference_only；商业P0路线闭集
  commercial_p0_route=[world_bank_indicators,
  unesco_uis_sdg4]，两候选许可均明标pending（世行逐源核
  待签、UIS share-alike口径裁定待落字）不冒充已清；
  payload/驾驶舱面带commercial_p0_route与
  unicef_commercial_use=False，blockers加
  unicef_cc_by_nc_internal_only_not_commercial_supply；
  计划种类unicef_commercial_use入EDU_FORBIDDEN具名
  education_forbidden_by_design；预览路线改商业候选+
  UNICEF仅内部参考+对照带许可标签；教育页P0表加许可/
  路线角色列与商业路线明标。
- verify.py 502,049B sha256 281cf43c… 亲跑 1568/1568
  exit=0（1561→1568，新增7项：UNICEF NC仅内部明标/
  商业路线剔除UNICEF/候选许可pending明标/页许可路线
  可见/UNICEF商用计划具名禁止/预览路线许可标签/
  驾驶舱API商业路线；旧预览路线断言同步新口径）。
  本地实起 PORT=9121 health200 sellable=0、login200。
边界：本地样本未部署，许可路线纠正不等于P0已采集/
全球已覆盖/教学开通/上线，p0_collected恒False、
lit_cells=0、生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 备份盘点快照新鲜度派生（骨架缺口6/7）
判定：备份面盘点数（仓33包最新2026-12-28、R2 7包最新
2026-12-27、r2_lag_days=1）写死在 payload，跨日后滞后天数
与现况都会变成假数，管理员分不清哪天盘点的、现在还算不算。
本件只补本地样本新鲜度派生，不补传、不删除、不恢复、不解密。
- app.py 681,388B sha256 599d57c4…（不新增文件、发布清单
  仍64件）：盘点快照日/仓最新/R2最新三日期常量具名，
  backup_inventory_freshness 按 Asia/Shanghai 当日派生
  inventory_age_days；r2_lag_days 只认快照内两日期差=1，
  repo/r2_age_days_at_snapshot 明标快照时点；当日
  inventory_snapshot_current_day/as_observed_at_snapshot，
  跨日 inventory_snapshot_stale_recheck_required/
  current_state=unknown_recheck_required（不假设新包已传
  或未传），未来日/坏日期具名 invalid 不猜；payload
  cold_backup、备份页快照行、驾驶舱面 backup_storage
  同口径，proofs_passed 恒0、四证0/4不翻。
- verify.py 504,443B sha256 9361f67c… 亲跑 1575/1575
  exit=0（1568→1575，新增7项：快照当日/跨日陈旧具名
  复查/未来日具名/坏日期具名/payload接线/页快照行/
  驾驶舱API同口径）。本地实起 PORT=9123 health200
  sellable=0、login200。
边界：本地样本未部署，新鲜度派生不等于盘点已复查/补传
回读/四证过关/上线，备份四证仍0/4、生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 总线面部署状态纠正（骨架缺口6）
判定：gw代理已于2026-12-28晚经掌舵人放行部署（LIUDI036
回执mesh-v1 3a5ef4a6、208件积压上线、6绑定保留、根200、
CLI三口与工作台聊天无key401），但总线面/驾驶舱聚合仍写
生产bundle2026-12-27旧版、新仓头未部署，照面施工会误判
部署未发生、重复申请放行。本件只补本地样本状态纠正，
不部署、不收费、不冒充主席已独立复测生产口。
- app.py 683,049B sha256 5faf8c0f…（不新增文件、发布清单
  仍64件）：bus_payload.production改gw_proxy_deployed=True、
  deployed_date=2026-12-28、version=mesh-v1 3a5ef4a6、
  previous_bundle=bd6775d7留痕、backlog208/bindings6/
  root200/no_key_401四口、evidence=liudi036_letter_reported、
  chair_independent_retest=False；欠账具名admin_worker_
  deployed=False、health_six_selftest_itemized=False、
  true_token_ticket_verified=False、charging_opened=False，
  future_push_cf_operator=commander_no_approval_cards；
  BUS_BLOCKERS删旧版/未部署/部署保留三项、加admin未部署/
  health六自测未逐项/真token核验欠账；总线页标题正文、
  驾驶舱gw_bus面与入口链接同口径，旧口径零残留断言。
- verify.py 505,967B sha256 59cad7be… 亲跑 1577/1577
  exit=0（1575→1577，新增2项：部署回执具名不冒充亲测/
  欠账具名收费关死；强化总线页与驾驶舱面断言）。
  本地实起 PORT=9125 health200 sellable=0、login200。
边界：本地样本未部署，状态纠正不等于admin已部署/health
六自测已逐项/真token已核验/会员已切换/上线，生产六闸
仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 数据类型链总线状态纠正（骨架缺口3/6）
判定：gw代理已于2026-12-28晚部署（LIUDI036回执），但数据类型
链桥接10行仍停bus_gw_production_not_connected，与总线面纠正后
口径矛盾，照面施工会误判总线未部署。本件只补本地样本状态
纠正，不接供给、不切换会员、不收费、不冒充主席已独立复测。
- app.py 684,140B sha256 a0912785…（不新增文件、发布清单
  仍64件）：桥接10行blocked_at改membership_supply_not_wired，
  blockers=[membership_not_switched/member_ticket_readback_
  owed/supply_port_not_wired]，chain带bus_gw_deployed=True/
  version=mesh-v1 3a5ef4a6/evidence=liudi036_letter_reported/
  chair_independent_retest=False；payload bus_gw段deployed
  True/supply_wired=False/membership_switched=False/
  charging_opened=False；数据类型页具名行同口径，旧口径
  零残留断言。gap8行bridge_missing_gap_row、SIPRI
  license_blocked不变，supply_ready_rows恒0。
- verify.py 507,170B sha256 1b692897… 亲跑 1579/1579
  exit=0（1577→1579，新增2项：链总线已部署供给未接线/
  页纠正可见旧口径零残留；旧链闭合断言同步新口径）。
  本地实起 PORT=9127 health200 sellable=0、login200。
边界：本地样本未部署，总线已部署不等于数据类型供给已接线/
会员已切换/真token已核验/上线，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 书办计数纠正268→290（骨架缺口6/7）
判定：书办日结2026-12-28 23:40报缺口290件（昨日268闭合0
+今日新22：硬17+待裁5，当日entry_events 0、embedding仍
阻断脑写），但大脑面/图纸面/驾驶舱聚合仍全写书办268，照面
施工会低估脑写欠账。本件只补本地样本计数纠正，不写脑、
不下载embedding、不冒充已闭合。
- app.py 684,769B sha256 16b32193…（不新增文件、发布清单
  仍64件）：brain_payload.embedding shuban_pending=290/
  closed=0，带shuban_as_of=2026-12-28T23:40+08:00、
  previous268/new22/hard17/pending_ruling5构成、
  evidence=assistant_clerk_daily_2026_12_28_2340、
  brain_entry_events_today=0；BRAIN_BLOCKERS改
  shuban_290_closed_0、BLUEPRINT_BLOCKERS改
  embedding_degraded_shuban_290；大脑页/图纸页/驾驶舱
  入口与聚合面同口径290/0，旧现况口径零残留断言
  （268只作昨日构成留痕）。
- verify.py 508,496B sha256 0f0f7364… 亲跑 1581/1581
  exit=0（1579→1581，新增2项：290构成证据标签/
  页与聚合无旧268；旧三处断言同步新口径）。
  本地实起 PORT=9129 health200 sellable=0、login200。
边界：本地样本未部署，计数纠正不等于书办已闭合/脑写
恢复/上线，书办290/0、生产六闸仍0/6、deploy_allowed
恒False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 阿拉丁tick观测快照新鲜度（骨架缺口6）
判定：阿拉丁面此前只写首tick首跑未证，未记2026-12-28 22:28
哨兵亲读实数（workflow active、运行0次、应到6 tick全缺席、
数据湖停滞约8.2h、根因未证），照面施工会低估停滞；23:13
观察结果未入面，若写死停滞时长跨时成假数。本件只补本地样本
观测快照与新鲜度派生，不点火、不手动dispatch冒充自动、
不假设已恢复或仍停滞。
- app.py 688,121B sha256 380ea0e9…（不新增文件、发布清单
  仍64件）：aladdin_tick_observation只认22:28快照实数带
  evidence=sentry_read_2026_12_28_2228_liudi034、next
  23:13结果未记录、再缺累计7只读查schedule+备CF主触发
  设计、manual_dispatch恒False；快照年龄按Asia/Shanghai
  派生，过观察点observation_state=tick_observation_stale_
  recheck_required、current_state=unknown_recheck_required，
  未来快照具名invalid；payload cron.tick_observation、页
  真渲染6缺席/8.2h/现况未知、驾驶舱聚合面同口径，
  blockers加tick_observation_stale_recheck_required。
- verify.py 509,985B sha256 1c21c866… 亲跑 1583/1583
  exit=0（1581→1583，新增2项：快照具名不冒充现况/
  新鲜度派生三态；强化页与聚合断言）。
  本地实起 PORT=9131 health200 sellable=0、login200。
边界：本地样本未部署，快照入面不等于tick已恢复/仍停滞/
CF主触发已建/上线，现况须复查真实schedule运行，生产六闸
仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 许可A7签批状态纠正（骨架缺口6）
判定：CMD036已裁A组7件签批落字、证据逐件落卡后生效
（落卡提交2b87dd87f，7卡licence_evidence入卡，主席亲核
提交在仓），openalex三证据未齐单独hold，C组2件
share-alike不签维持hold；许可面仍写A8证据欠账/未签核，
照面施工会误判许可进度。本件只补本地样本口径纠正，
不点火、不首抓、不冒充可卖。
- app.py 689,069B sha256 2fc596d6…（不新增文件、发布清单
  仍64件）：LICENCE_GROUPS A组state改evidence_landed_7_
  openalex_hold、C组改share_alike_hold_unsigned，payload带
  a_evidence_landed_signed=7/a_openalex_hold=1/
  c_share_alike_hold=2/evidence_landing_commit=2b87dd87f
  证据标签，signoff_draft_only=False，signoff_is_sellable/
  ignition恒False；blockers改openalex欠证+C2 hold+B2+D1；
  许可页/驾驶舱入口与聚合面同口径，旧口径零残留。
- verify.py 510,887B sha256 273652d9… 亲跑 1585/1585
  exit=0（1583→1585，新增2项：A7落卡标签/页纠正无旧
  口径；旧许可页断言同步新口径）。本地实起 PORT=9133
  health200 sellable=0、login200。
边界：本地样本未部署，签批生效不等于可卖/点火/首抓/
上线，三锁0/19、生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 网盘云端办公面亲验快照纠正（骨架缺口6）
判定：云端面仍写页面2分钟刷新/浏览器自测欠账/未亲验，与
2026-12-28晚主席亲验（工作台与网盘登录成功、六按钮手机3x2、
页眉真时间LIUDI031、CMD034不恢复2分钟同步、gw网盘工具list
亲测、六弟六项自测LIUDI030）不符，照面施工会误判。本件只补
本地样本口径纠正带证据标签，不冒充现况/上线。
- app.py 691,207B sha256 513e7d86…（不新增文件、发布清单
  仍64件）：CLOUD_VERIFIED_SNAPSHOT具名日期/证据/登录亲验/
  3x2/页眉真时间/源路径/gw工具亲测，snapshot_is_current_
  state恒False跨日须复查；sync_cadence改hourly_overwrite+
  two_minute_sync_restored恒False；browser_self_test_owed
  改False带证据；blockers改聊天投递主席未亲测/推送修复部署
  未证/快照陈旧须复查；云端页/驾驶舱聚合面同口径旧口径
  零残留。手机站点卡挤压明标Davflare开发者工作不修。
- verify.py 512,461B sha256 9cfde3d3… 亲跑 1587/1587
  exit=0（1585→1587，新增2项：快照卡点具名/源路径具名；
  旧云端断言同步新口径）。本地实起 PORT=9135 health200
  sellable=0、login200。
边界：本地样本未部署，快照亲验不等于现况已复查/聊天投递
已亲测/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP工单期限/逾期派生（骨架缺口6）
判定：ERP工单有拟单/确认/取消/编辑/指派负责人，但无期限，
逾期/临期看不见，半自动链缺时间一环。本件只补本地样本期限
登记与只读派生，不接提醒、不执行、不冒充实时。
- app.py 696,060B sha256 17ae284f…（不新增文件、发布清单
  仍64件）：POST /cockpit/erp/due 管理员专属未登录401，
  draft/confirmed可设/改/清期限落盘0600（update_record），
  cancelled具名erp_ticket_state_not_due_settable不复活、
  坏日期invalid_erp_due_date、无变更erp_ticket_due_no_change、
  未知404；erp_due_view闭集no_due_date/overdue/due_today/
  due_soon(≤7天)/scheduled/invalid_due_date/cancelled，
  today按Asia/Shanghai派生、已取消不计逾期，payload每行带
  due_view、ticket_summary带overdue/due_soon/no_due_date，
  页期限列+逐件日期表单+汇总，审计只记编号与结果不记标题，
  reminder_wired恒False。
- verify.py 515,402B sha256 851ac2f5… 亲跑 1596/1596
  exit=0（1587→1596，新增9项：派生闭集/新单无期限/登录墙/
  设逾期不执行/无变更坏日期具名/未知404/取消具名汇总排除/
  页表单列汇总/审计脱敏；旧ERP页汇总断言同步新口径）。
  本地实起 PORT=9137 health200 sellable=0、login200。
边界：本地样本未部署，设期限不等于提醒已接/执行/实时/上线，
执行仍403关死、全自动等掌舵人一句话，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全案件人工复核结论（骨架缺口6）
判定：安全案件只有登记 pending_review 与撤回，人工复核结论
无处落账，复核完只能堆在待复核或撤回抹掉。本件只补本地
样本复核结论登记，不处置账号、不裁申诉、不冒充上线。
- app.py 701,776B sha256 924a0a19…（不新增文件、发布清单
  仍64件）：POST /cockpit/safety/cases/review 管理员专属
  未登录401，结论闭集 needs_more_evidence/no_violation_
  found/escalate_to_helmsman，pending_review→reviewed 落盘
  0600写失败回滚、已复核/已撤回/未知/闭集外具名拒绝、
  已复核不许撤回抹结论，payload 带 pending/reviewed 总数
  与 review_summary、review_is_enforcement/appeal_decision
  恒False，页待复核/已复核汇总+复核表单，驾驶舱聚合面
  同口径，审计只记结论不记标题；处置/封禁/申诉裁决/部署
  仍403关死。
- verify.py 518,550B sha256 cc7f967b… 亲跑 1603/1603
  exit=0（1596→1603，新增7项：待复核登记/登录墙/结论落账
  不处置/具名拒绝与撤回护栏/落盘重启0600/页表单汇总/
  审计脱敏）。本地实起 PORT=9139 health200 sellable=0、
  login200。
边界：本地样本未部署，复核结论不等于处置/申诉裁决/正式
鉴权/上线，enforced/account_actioned恒False，生产六闸
仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单筛选（骨架缺口6）
判定：ERP工单状态/负责人/期限已可视化，但列表不能筛，
逾期/未指派/已确认单找不出。本件只补本地样本只读筛选，
不执行、不接提醒、不冒充实时。
- app.py 705,234B sha256 f928b698…（不新增文件、发布清单
  仍64件）：erp_payload(state/assignee/due) 三闭集筛选
  页/API同口径，状态draft/confirmed/cancelled、负责人
  三人+unassigned、期限due_view七态，坏值具名
  invalid_erp_filter_state/assignee/due 页/API回400，
  filtered_total/filtered_summary按筛选后全部行汇总、
  ticket_summary仍全量口径不混，页筛选表单保选中+筛选后
  汇总行，执行仍403关死、reminder_wired恒False。
- verify.py 520,585B sha256 38803219… 亲跑 1610/1610
  exit=0（1603→1610，新增7项：组合筛选/未指派/坏值具名/
  API筛选/API坏值400/页表单保筛选/页坏值400）。
  本地实起 PORT=9141 health200 sellable=0、login200。
边界：本地样本未部署，筛选不等于执行/提醒/实时/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群@提及与提及未读（骨架缺口6）
判定：两内部群消息/未读/已读游标已齐，但无@提及，找谁
处理只能全量未读里翻。本件只补本地样本提及派生与提及
未读，不接提及通知、不冒充实时。
- app.py 707,832B sha256 fb7e53e1…（不新增文件、发布清单
  仍64件）：group_mentions闭集掌舵人/DeepRhys/六弟照正文
  实时派生不另存，@DeepRhysX/闭集外@外人不认，编辑自动
  更新、撤回清正文即清提及；payload每条带mentions、
  mention_options、mention_notification_wired恒False；
  read_state每成员带mentioned_unread_count（本人/已撤回
  不计、标已读清零），左栏徽标带mentioned_per_group/
  mentioned_unread_total，群页提及未读行+逐条提及标记。
- verify.py 522,813B sha256 8b46e9de… 亲跑 1617/1617
  exit=0（1610→1617，新增7项：闭集边界/payload提及未读/
  页显/编辑清提及/撤回清提及/标已读清提及/徽标汇总）。
  本地实起 PORT=9143 health200 sellable=0、login200。
边界：本地样本未部署，提及派生不等于提及通知/实时/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 BYO-Key断开（骨架缺口6）
判定：BYO-Key此前只能配置不能撤销，用户钥匙用户层却无撤销口，
只能靠隐私删除连会话一起清。本件只补本地样本本人配置态断开，
不存钥匙、不进总线、不冒充生产鉴权。
- app.py 709,872B sha256 32e6731a…（不新增文件、发布清单
  仍64件）：disconnect_byo_key只清本人configured/provider，
  语言/称呼/会话/他人配置不动，未配置具名
  unchanged_not_configured不冒充已断开；POST
  /cockpit/settings/byo-key/disconnect登录墙401、审计只记
  state不记钥匙；settings payload带disconnect_available/
  disconnect_path，设置页已配置才显断开按钮、未配置具名空。
- verify.py 525,021B sha256 2b7a5c6c… 亲跑 1624/1624
  exit=0（1617→1624，新增7项：payload可断开/登录墙/页按钮
  无钥匙/只断本人他人保留/未配置具名/页具名空/审计脱敏）。
  本地实起 PORT=9145 health200 sellable=0、login200。
边界：本地样本未部署，断开配置态不等于生产钥匙托管/正式
鉴权/上线，key_stored恒False、bus恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单进度备注（骨架缺口6）
判定：ERP工单有负责人/期限/筛选，但进展无处记，接手人
看不到做到哪一步。本件只补本地样本备注追加，不执行、
不接提醒/实时、不冒充协同已通。
- app.py 713,511B sha256 61d17ff6…（不新增文件、发布清单
  仍64件）：add_erp_note draft/confirmed可记、cancelled
  具名erp_ticket_state_not_notable不复活，空/超500字/未知
  具名、每单封顶50条，落盘0600（update_record）；POST
  /cockpit/erp/note管理员专属未登录401、审计只记编号与
  结果不记正文；payload带note_max_chars/notes_per_ticket
  _cap、汇总notes_total/with_notes，页加进度备注列+逐件
  记进度表单，realtime_synced恒False、executed恒False。
- verify.py 526,755B sha256 4f73fa80… 亲跑 1631/1631
  exit=0（1624→1631，新增7项：空/超长/未知具名/追加落盘
  汇总/登录墙/端点/页列表单/取消后具名/审计脱敏；旧汇总
  文案断言2项同步新口径）。本地实起 PORT=9147 health200
  sellable=0、login200。
边界：本地样本未部署，备注不等于执行/提醒/实时/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 外观/锁屏按主人隔离（骨架缺口6）
判定：皮肤/玻璃/光/旋转/星点/提醒/锁屏此前全局一份，
任一用户改外观串到他人、一人锁屏全员被锁。本件只补本地
样本按主人隔离，不接皮肤资产、不冒充正式鉴权/上线。
- app.py 717,855B sha256 0fa1f0d5…、state_store.py 9,583B
  2851bfd8…（不新增文件、发布清单仍64件）：USER_APPEARANCE
  每人一份、APPEARANCE保留管理员别名兼容旧落盘，非管理员
  按主人哈希落盘0600（state_store user_appearance白名单段、
  原始user_id不落盘、锁屏会话级不落盘）；外观面/API/锁屏/
  驾驶舱入口/聚合面/中心舞台全按会话主人，appearance_scope
  =per_user_isolated明标；隐私导出account段带本人外观、
  本地删除清本人外观/锁屏回默认counts带appearance_removed。
- verify.py 529,730B sha256 a2d27638… 亲跑 1638/1638
  exit=0（1631→1638，新增7项：按主人更新不串写/锁屏隔离/
  页显本人值/导出本人/落盘重启0600无原始id无锁/删除本人/
  API scope具名）。本地实起 PORT=9149 health200 sellable=0、
  login200。
边界：本地样本未部署，隔离不等于皮肤资产/正式鉴权/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单关键词搜索（骨架缺口6）
判定：ERP工单有状态/负责人/期限筛选，但无关键词搜索，
按编号/标题/备注找单只能翻。本件只补本地样本只读搜索，
不执行、不接提醒/实时、不冒充协同已通。
- app.py 718,870B sha256 9541dc11…（不新增文件、发布清单
  仍64件）：erp_payload q≤100字、超长具名
  invalid_erp_search_query 页/API回400，编号/标题/部门/
  负责人/备注正文大小写不敏感命中，与三筛选组合，
  filters带q、search_fields明标，filtered_total/
  filtered_summary按命中后汇总；页筛选表单加关键词输入
  保值，审计view_erp不记搜索词，执行仍403关死。
- verify.py 531,419B sha256 8c6d1a2a… 亲跑 1646/1646
  exit=0（1638→1646，新增8项：标题大小写/备注与编号/
  组合筛选/超长具名/API/API坏值400/页保值/审计脱敏）。
  本地实起 PORT=9151 health200 sellable=0、login200。
边界：本地样本未部署，搜索不等于执行/提醒/实时/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全案件申诉登记（骨架缺口6）
判定：安全案件人工复核结论已落账，但已复核案件无申诉登记
入口，申诉只有设计标记 appeal.live=False。本件只补本地样本
申诉登记，不裁申诉、不处置账号、不冒充正式鉴权/上线。
- app.py 724,324B sha256 002fa0d0…（不新增文件、发布清单
  仍64件）：POST /cockpit/safety/cases/appeal 管理员专属，
  仅 reviewed 案件可登记，理由闭集 new_evidence/
  mistaken_identity/procedure_error/disproportionate，
  appeal_state=appeal_pending 落盘0600写失败回滚；未复核
  safety_case_not_appealable、重复 safety_appeal_already_
  pending、闭集外 unknown_safety_appeal_ground、已撤回/
  未知具名拒绝；payload/页/驾驶舱聚合面 appeal_total/
  appeal_summary/appeal_pending_total 同口径，preview 带
  appeal_state，审计不记标题，appeal-decide/enforce/ban
  仍403，appeal_registration_is_decision恒False。
- verify.py 534,442B sha256 b6070706… 亲跑 1657/1657
  exit=0（1646→1657，新增11项：未复核具名/坏理由具名/
  登记/重复具名/payload汇总聚合/preview状态/落盘重启
  0600/登录墙/页表单/裁决仍403/审计脱敏）。本地实起
  PORT=9153 health200 sellable=0、login200。
边界：本地样本未部署，申诉登记不等于申诉裁决/处置/正式
鉴权/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 顶栏天气城市用户自设（骨架缺口3/6）
判定：图纸顶栏天气城市只能用户自设、永不请求精确位置，
此前只有预览下拉 location_mode，无真设置、未设与已设无从
区分。本件只补本地样本本人城市设置，不抓天气、不请求定位、
不冒充天气源已接。
- app.py 729,054B sha256 43fd6e75…、state_store.py 9,633B
  4f1108ca…（不新增文件、发布清单仍64件）：weather_city 进
  本人设置按主人隔离、主人哈希落盘0600（原始user_id不落盘、
  未设不写键、坏值具名invalid_weather_city/unknown_weather_
  city_action、写失败回滚具名）；POST /cockpit/skeleton/
  topbar/weather-city set/clear闭集登录墙、审计只记状态不记
  城市；顶栏页/API与设置payload显本人城市或具名空
  named_empty_no_user_set_city，precise_location_requested/
  geolocation_requested/weather_source_connected恒False；
  隐私导出account段带本人城市、本地删除清本人城市。
- verify.py 538,119B sha256 d9125770… 亲跑 1667/1667
  exit=0（1657→1667，新增10项：具名空/坏值/按主人隔离/
  导出本人/落盘重启0600无原始id/登录墙/端点设清/页表单/
  审计脱敏/删除清城市），登记后复跑仍全绿。本地实起
  PORT=9155 health200 sellable=0、login200。
边界：本地样本未部署，设城市不等于天气源/定位/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 左栏账号徽标接本地待处理真数（骨架缺口3/6）
判定：左栏六大类只有收藏记忆徽标接了群未读，团队账号类
（注册/找回/安全三面归位）徽标仍具名空，管理员看不到本地
待处理积压。本件只补本地样本计数接线，不显身份、不接生产。
- app.py 732,398B sha256 700f0e9d…（不新增文件、发布清单
  仍64件）：account_attention_badge 管理员专属，徽标=
  待处理注册（两状态只计一次，邮箱验证同店不双计）+
  待处理找回+安全待复核+安全申诉待裁，components分项
  明标、只显计数不显邮箱/标题；非管理员/无会话具名空
  named_empty_admin_only 不显数防枚举，账号类徽标保持
  None。左栏 payload/page/API 按会话主人取徽标，页显
  总数与四分项，production_connected/realtime恒False。
- verify.py 541,306B sha256 daeb6598… 亲跑 1673/1673
  exit=0（1667→1673，新增6项：非管理员具名空/三路待处理
  增量+3分项闭合/账号类接线/API不泄身份/页显分项/
  清理后回基线；左栏闭合旧断言同步新口径）。本地实起
  PORT=9157 health200 sellable=0、login200。
边界：本地样本未部署，徽标计数不等于生产徽标源/实时/
正式鉴权/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 线图/媒体偏好按主人隔离（骨架缺口6）
判定：线图自选图与媒体种类/音量/静音此前全局一份，任一用户
改偏好串到他人，驾驶舱聚合面恒显管理员一份。本件只补本地
样本按主人隔离，不接生产数据源/媒体源、不冒充上线。
- app.py 739,386B sha256 8b42762c…、state_store.py 11,882B
  9950317e…（不新增文件、发布清单仍64件）：USER_CHART_PREF/
  USER_MEDIA_PREF 每人一份，CHART_PREF/MEDIA_PREF 保留管理员
  别名兼容旧落盘；非管理员主人哈希落盘 user_chart/user_media
  0600（原始user_id不落盘、未触碰条目保存不抹、坏值具名
  state_*_owner/entry/type/value、写失败回滚具名）；线图/媒体
  页/API/驾驶舱聚合面按会话主人，preference_scope=
  per_user_isolated 明标；隐私导出account段含本人线图/媒体
  偏好，本地删除清本人偏好 counts带chart_media_pref_removed。
- verify.py 544,851B sha256 1851f742… 亲跑 1680/1680
  exit=0（1673→1680，新增7项：线图隔离/媒体隔离/导出本人
  无原始id/落盘重启0600/线图API口径/媒体页本人音量/删除
  本人他人保留）。本地实起 PORT=9159 health200 sellable=0、
  login200。
边界：本地样本未部署，偏好隔离不等于生产数据源/媒体源/
正式鉴权/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 隐私删除群足迹闭合（骨架缺口6）
判定：隐私本地删除此前只清本人群原文，他人行上本人反应、
本人置顶与每群已读游标删后仍留，删除不闭合；导出包也不带
本人足迹计数。本件只补本地样本足迹闭合，不接生产删除。
- app.py 742,363B sha256 f4adec32…（不新增文件、发布清单
  仍64件）：purge_sender 一次落盘清四路——本人原文、他人行
  本人反应（他人反应保留）、本人置顶（他人置顶保留）、本人
  已读游标（他人游标保留），返回 reactions_removed/
  pins_removed/read_cursors_removed；深拷贝备份、写失败行与
  游标一并回滚具名 group_message_write_failed。隐私删除
  counts 带 group_reactions_removed/group_pins_removed/
  group_read_cursors_removed；导出 group_messages_own 带
  reactions_given_total/pins_made_total/read_cursors_own
  只计数不带原文，非管理员具名空不带管理员足迹。
- verify.py 548,313B sha256 6a036cd4… 亲跑 1685/1685
  exit=0（1680→1685，新增5项：导出足迹计数/非管理员空/
  purge四路闭合他人保留/落盘重启0600/写失败回滚）。
  本地实起 PORT=9161 health200 sellable=0、login200。
边界：本地样本未部署，足迹闭合不等于生产删除/正式鉴权/
上线，production_deleted恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全页已复核/申诉行可视化（骨架缺口6）
判定：安全 payload 已带 reviewed_cases/appeal_cases，但安全页
只有待复核表，已复核/申诉只有计数，管理员看不到哪件什么
复核结论/申诉理由，只能读 JSON。本件只补本地样本只读行表，
不处置、不裁申诉、不冒充正式鉴权/上线。
- app.py 743,763B sha256 cce28f5e…（不新增文件、发布清单
  仍64件）：safety_page 加 reviewed_cases 表（title/category/
  review_verdict/appeal_state）与 appeal_cases 表（title/
  appeal_ground/review_verdict/appeal_state），空集具名
  reviewed_empty/appeal_empty，数据标签未译明标；撤回件标题
  已清不入两表。
- verify.py 549,778B sha256 144c60ba… 亲跑 1689/1689
  exit=0（1685→1689，新增4项：已复核行/申诉行/撤回标题
  不上页/payload闭合 enforced恒False），登记后复跑仍全绿。
  本地实起 PORT=9163 health200 sellable=0、login200。
边界：本地样本未部署，行可视化不等于处置/申诉裁决/正式
鉴权/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 对话失败/过期主人可见（骨架缺口2）
判定：对话队列 failed/expired 终态此前从主人清单消失，
主人不知道问题已死、只能以为还在等。本件只补本地样本
终态元数据可见，不接对话引擎、不编答案。
- skeleton_input.py 51,621B sha256 1ec291c6…、app.py
  744,751B 44e6bc24…（不新增文件、发布清单仍64件）：
  list_own 带 terminal_items/terminal_own_total/
  terminal_by_state（failed/expired分开计），只列本人、
  只显 intent/target/state/attempts/登记时刻/哈希前缀，
  原文已清 text_scrubbed=True、answer恒None，他人/旧无主
  不列不泄存在，坏主人具名空；底部输入页加「我的失败/
  过期」区，隐私导出 dialogue_queue_own 带终态计数与
  元数据（text_echoed=False）。
- verify.py 551,755B e7cfe535… 亲跑 1693/1693 exit=0
  （1689→1693，新增4项：失败+过期本人可见原文不回显/
  他人隔离坏主人具名空/页终态区/导出终态元数据），
  登记后复跑仍全绿。本地实起 PORT=9165 health200
  sellable=0、login200。
边界：本地样本未部署，终态可见不等于对话引擎接线/上线，
engine_wired恒False、答案恒空，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 左栏数据工具徽标接ERP期限真数（骨架缺口3/6）
判定：左栏收藏记忆/团队账号徽标已接本地真数，数据工具类
（ERP工单面归位）徽标仍具名空，ERP逾期/临期管理员在左栏
看不到。本件只补本地样本计数接线，不显标题、不接提醒/生产。
- app.py 747,658B sha256 14ae7a14…（不新增文件、发布清单
  仍64件）：tools_attention_badge 管理员专属，徽标=
  ERP已逾期+今日到期+7天内临期，每单按 erp_due_view 状态
  只计一次，已取消/远期/无期限不计，components分项明标、
  只显计数不显标题；非管理员/无会话具名空
  named_empty_admin_only 不显数（ERP内部面），工具类徽标
  保持 None。左栏 payload/page/API 按会话主人取徽标，页显
  总数与三分项，reminder_wired/production_connected/
  realtime恒False。
- verify.py 554,769B sha256 8d8392dd… 亲跑 1699/1699
  exit=0（1693→1699，新增6项：非管理员具名空/四单期限
  增量+3远期不计分项闭合/工具类接线/API不泄标题/页显
  分项/取消后回基线；左栏闭合旧断言同步新口径）。
  本地实起 PORT=9167 health200 sellable=0、login200。
边界：本地样本未部署，徽标计数不等于提醒/生产徽标源/
实时/正式鉴权/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 安全申诉撤回（骨架缺口6）
判定：安全申诉登记后无撤回，误登记/理由错永久占
appeal_pending 待裁、左栏账号徽标一直计数，改不了清不掉。
本件只补本地样本申诉撤回留痕，不裁申诉、不处置账号。
- app.py 753,393B sha256 916c9caa…（不新增文件、发布清单
  仍64件）：POST /cockpit/safety/cases/appeal-withdraw
  管理员专属未登录401，原因闭集 mistaken_ground/
  duplicate_appeal/no_longer_needed/superseded；只撤
  appeal_pending，清待裁三字段留 appeal_withdrawn_at/
  reason/ground/total 痕，复核结论保留，撤回后可按正确
  理由重新登记（计数累加）；无待裁/未知/已撤回案件/闭集外
  具名拒绝，落盘0600写失败回滚，旧文件兼容新字段校验；
  payload 带 appeal_withdraw_reasons/appeal_withdrawn_total/
  appeal_withdraw_is_decision恒False，安全页加撤回表单与
  计数行，审计只记原因/结果不记标题。
- verify.py 558,366B e36a81be… 亲跑 1708/1708 exit=0
  （1699→1708，新增9项：无待裁具名/坏原因+未知具名/
  撤回保结论留痕/重登记再撤计数2/落盘重启0600/登录墙/
  端点管理员/页表单/审计脱敏），登记后复跑仍全绿。
  本地实起 PORT=9169 health200 sellable=0、login200。
边界：本地样本未部署，申诉撤回不等于申诉裁决/处置/正式
鉴权/上线，enforced恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 已验证待放行管理员驳回（骨架缺口6）
判定：已验证待放行注册过 TTL 保留、此前无任何处置路径，
误登记/重复/滥用行邮箱永久占用（一邮箱一账号），管理员
只能看不能清。本件只补具名原因驳回，不建账号、不发邮件。
- registration.py 23,400B sha256 c7f02543…：VERIFIED_REJECT_
  REASONS 闭集四项 duplicate_account/mistaken_registration/
  abuse_suspected/no_longer_needed，reject_verified_pending
  只驳 email_verified_pending_release，未验证具名
  registration_not_verified_state、未知404、闭集外具名、
  坏邮箱具名，哈希随记录清、邮箱释放、落盘0600写失败回滚；
  原 reject_pending 驳已验证仍具名拒绝不变（不静默删）。
- app.py 755,356B 01917ca2…（不新增文件、发布清单仍64件）：
  POST /cockpit/registration/reject-verified 管理员专属未登录
  401，审计只记闭集原因/错误不记邮箱，payload 带
  verified_reject_reasons，管理员注册页已验证行加原因下拉
  表单，公开 /register 无表单不显邮箱防枚举不变。
- verify.py 562,257B 3cb7b78d… 亲跑 1716/1716 exit=0
  （1708→1716，新增8项：未验证具名/坏原因+未知具名/登录墙/
  页表单原因/公开页无表单无邮箱/端点驳回释放邮箱可重注册/
  审计脱敏只记原因/落盘重启0600），登记后复跑仍全绿。
  本地实起 PORT=9171 health200 sellable=0、login200。
边界：本地样本未部署，驳回不等于正式鉴权/账号激活/邮件
投递/上线，account_created/email_sent恒False，生产六闸
仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 草稿登记管理页（骨架缺口6）
判定：21面草稿统一撤回端点此前无任何页面入口，管理员在
界面上看不到21集合各登记了什么、也点不了撤回，只能手敲
端点。本件只补本地样本管理员管理页，不接生产、不执行。
- app.py 760,441B sha256 998ac192…（不新增文件、发布清单
  仍64件）：drafts_payload/drafts_page + GET /cockpit/drafts
  与 /api/cockpit/drafts 管理员专属未登录401；21集合计数+
  title/name身份清单（其它字段不入）、同名多件ambiguous
  无撤回按钮、无title/name具名计数不编身份、逐件撤回表单
  走既有端点、HTML成功302回管理页、审计只记集合与结果。
- verify.py 565,538B fc4d98e2… 亲跑 1722/1722 exit=0
  （1716→1722，新增6项：payload闭合歧义无身份/页API登录墙/
  页表单歧义具名/API同口径/HTML撤回回跳消失/审计脱敏），
  登记后复跑仍全绿。本地实起 PORT=9173 health200
  sellable=0、login200、drafts未登录401。
边界：本地样本未部署，管理页不等于各面生产接线/执行/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 草稿管理入口接驾驶舱聚合面（骨架缺口6）
判定：草稿登记管理页建成后仍是孤儿页，驾驶舱聚合面无入口、
无计数，管理员只能手敲地址才找得到。本件只补入口接线，
不接生产、不执行。
- app.py 762,547B sha256 1f85da9c…（不新增文件、发布清单
  仍64件）：drafts_admin_summary 管理员显21集合真数汇总
  （record_total/非空集合/同名歧义/无身份，身份正文不入），
  非管理员 visible=False、path/计数全None、
  named_empty_admin_only 不泄登记规模；cockpit_payload
  admin_tools.drafts 同口径，驾驶舱页管理员显入口链接+共N件、
  非管理员只显具名空无链接。
- verify.py 567,846B bc56d7e8… 亲跑 1727/1727 exit=0
  （1722→1727，新增5项：汇总计数增减/非管理员具名空与
  聚合面同口径/页入口真数/API同汇总/撤回后计数回落）。
  本地实起 PORT=9175 health200 sellable=0、login200、
  drafts未登录401。
边界：本地样本未部署，入口接线不等于各面生产接线/执行/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 草稿管理页搜索/集合筛选（骨架缺口6）
判定：草稿登记管理页建成后仍无查找手段，21集合各上限
1000件，管理员找一件登记只能逐集合翻。本件只补本地样本
搜索/筛选，不接生产、不执行。
- app.py 766,064B sha256 fad0db40…（不新增文件、发布清单
  仍64件）：drafts_payload(q, collection)，q≤100字按集合名/
  title/name 身份大小写不敏感子串匹配，正文其它字段永不
  参与搜索、不入审计（审计只记 filtered 计数）；collection
  限21闭集，超长/闭集外具名 invalid_drafts_search_query/
  invalid_drafts_collection_filter 页/API同口径400；
  filtered_collection/identity/record_total 筛选后汇总与
  全量分开，无命中 named_empty_no_drafts_match 不编造，
  无 title/name 记录只在无 q 时列计数；管理页加搜索表单
  保 q/集合选中、清除筛选链接，逐件撤回表单不变。
- verify.py 570,415B ef1e79d7… 亲跑 1736/1736 exit=0
  （1727→1736，新增9项：身份搜索大小写不敏感/正文永不
  命中具名空/集合筛选收窄/坏值具名/页表单保筛选正文不泄/
  API同口径/API坏集合400/页坏查询400/撤回后搜索清零），
  登记后复跑仍全绿。本地实起 PORT=9177 health200
  sellable=0、login200、drafts未登录401。
边界：本地样本未部署，搜索筛选不等于各面生产接线/执行/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 持久备份补隐私派生文件（骨架缺口6）
判定：隐私按主人隔离后，非管理员同意/导出/删除登记落
同目录主人哈希派生文件，持久层备份此前只备十五路基文件
（含管理员隐私基文件），恢复预览/真恢复会静默丢全部
非管理员隐私登记。本件只补本地备份演练闭合，不真恢复、
不冒充备份四证。
- persistence_backup.py 13,055B sha256 95a3d2af…：扫描隐私
  基文件同目录 stem-<16位哈希>后缀 派生文件一并入备，
  条目名只记 privacy-<哈希> 不记邮箱/源路径；派生文件
  符号链接/松权限/坏JSON具名拒绝、上限10000件具名；
  非哈希杂文件不入备。verify 认十五路基条目+闭集派生
  条目、文件集与清单逐件闭合，旧十五路备份仍可校验；
  restore_preview 带派生目标 would_overwrite 仍不执行；
  status 带 privacy_owner_files_total/in_backup_scope，
  无隐私路径具名 None 不编数。
- app.py 766,228B 47993a3a…（不新增文件、发布清单仍64件）：
  放行页持久备份行显派生文件总数与入备口径，API 同口径。
- verify.py 573,800B 3ec34d6a… 亲跑 1744/1744 exit=0
  （1736→1744，新增8项：status计数/派生入备杂文件不入/
  清单无源路径/校验16条/预览派生目标/松权限具名不留半备/
  旧十五路仍可验/放行页API同口径），登记后复跑仍全绿。
  本地实起 PORT=9179 health200 sellable=0、login200。
边界：本地样本未部署，备份演练不等于备份四证/真恢复/
上线，restore_applied恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 放行预检对齐备份口径（骨架缺口6）
判定：持久备份已补隐私派生文件，但发布前预检此前只核十五路
基文件存在/父目录可写/0600，不核基文件符号链接、完全漏隐私
按主人派生文件——派生松权限/损坏/符号链接时预检可报
config_ready 而备份具名拒绝，两口径打架，放行判断会被误导。
本件只补预检与备份同口径，不部署、不真恢复。
- release_preflight.py 6,564B sha256 c170a113…：复用
  persistence_backup 派生扫描（不另写一份模式防漂移），
  十五路基文件符号链接具名 *_is_symlink；派生文件逐件核
  符号链接/缺失/0600/JSON对象，卡点只记种类去重
  （privacy_owner_file_is_symlink/missing/mode_not_0600/
  not_json_object、超上限 privacy_owner_files_too_many），
  哈希/路径/邮箱永不入卡点；结果带
  privacy_owner_files_total（无隐私路径具名 None 不编数）与
  privacy_owner_files_in_preflight_scope=True。
- app.py 766,443B 75f5299c…（不新增文件、发布清单仍64件）：
  放行页预检行显派生文件总数与同口径说明，API 同口径。
- verify.py 576,069B 6418238a… 亲跑 1750/1750 exit=0
  （1744→1750，新增6项：派生好文件计数无卡点/松权限具名
  且哈希路径不泄/坏JSON具名/派生符号链接具名/基文件符号
  链接具名与备份对齐/无隐私路径总数具名None）。顺带修一处
  偶发红：request-id 坏值丢弃断言原查生成ID不含子串 bad，
  随机 hex 可含 bad 致约百分之二偶发误红，改查不等于坏值
  原样，语义不变。本地实起 PORT=9181 health200
  sellable=0、login200。
边界：本地样本未部署，预检对齐不等于备份四证/真恢复/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 数据类型已选人数汇总（骨架缺口6）
判定：数据类型选择此前只在会员详情逐人可见，管理员看不出
每个数据类型被多少人深选、已存与样本各多少、降档超配额
几人。本件只补本地样本计数汇总，不接生产供给、不收费。
- app.py 769,619B sha256 cd5a41cf…（不新增文件、发布清单
  仍64件）：data_type_selection_summary 已知样本用户逐人走
  user_selection_view 同口径（已存胜样本、超配额具名不截断），
  by_type 19行 selected/saved/sample 三计数、by_tier 分档、
  users_with/without、saved/sample/over_quota 人数；只计数
  不给身份（邮箱/user_id 永不入、identities_included=False），
  选择店未知主人无档位可复验不冒充计入（store_owners_total
  分开报、unknown_store_owners_counted=False），gap行恒0。
  /api/data-types 带 selection_summary，数据类型页加已选人数
  （已存/样本）列与汇总行同口径。
- verify.py 579,196B b0f2977b… 亲跑 1756/1756 exit=0
  （1750→1756，新增6项：汇总总数一致/无身份gap恒0/保存
  增量/恢复基线/API同口径/页列汇总），登记后复跑仍全绿。
  本地实起 PORT=9183 health200 sellable=0、login200、
  /api/data-types 未登录401。
边界：本地样本未部署，已选汇总不等于生产用户选择/供给接线/
上线，supply_ready恒False，生产六闸仍0/6、deploy_allowed
恒False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 知识教学需求汇总（骨架缺口6）
判定：知识教学国家×年级×科目选择已按主人落盘、会员详情
逐人可见，但管理员看不出需求分布，教育P0补源没有优先级
依据。本件只补管理员计数汇总，不开通栏目、不编课程。
- app.py 774,341B sha256 e7f74180…（不新增文件、发布清单
  仍64件）：teaching_selection_summary 管理员专属，已知
  样本用户逐人同口径 saved/complete/partial/without 分开，
  by_country16/by_grade10/by_subject9 全闭集计数、by_cell
  只列完整格按人数降序且 cell_state=grey_gap；只计数不给
  身份（邮箱/user_id 永不入、identities_included=False），
  选择店未知主人不冒充计入（store_owners_total 分开报、
  unknown_store_owners_counted=False）。非管理员
  named_empty_admin_only 计数全 None 不显数。
  /api/teaching 带 selection_summary，教学页加需求汇总行
  同口径（管理员显真数+热门格、非管理员具名空）。
- verify.py 583,107B a2e82229… 亲跑 1763/1763 exit=0
  （1756→1763，新增7项：汇总闭合/无身份/完整部分增量/
  恢复基线/非管理员具名空/API同口径/页汇总行），登记后
  复跑仍全绿。本地实起 PORT=9185 health200 sellable=0、
  login200、/api/teaching 未登录401。
边界：本地样本未部署，需求汇总不等于教学开通/供给就绪/
上线，栏目仍 OFF_RESERVED 管理员同灰、lit_cells=0，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP工单 CSV 导出（骨架缺口6）
判定：ERP工单已有状态/负责人/期限筛选+关键词搜索，但筛选
后无整表导出，管理员只能逐件抄。本件只补本地样本导出，
不执行、不提醒、不接实时。
- app.py 777,213B c0ce2cfc…（不新增文件、发布清单仍64件）：
  erp_csv_bytes 与 erp_payload 筛选同口径导出筛选后全部行，
  列闭集含备注/期限派生/confirmed_by/cancel_reason 与
  executed=False/sample_data/deployed/sellable/charging
  明标，公式注入单元格引号前缀；GET /cockpit/erp/export.csv
  管理员专属未登录401、坏筛选具名400、附件 erp-sample.csv、
  审计 export_erp_csv 只记 query_keys:filtered_total 不记
  标题/搜索词；ERP页导出链接保 state/assignee/due/q 筛选。
- verify.py 584,784B fcd85ba8… 亲跑 1769/1769 exit=0
  （1763→1769，新增6项：登录墙/筛选行明标/公式注入前缀/
  坏筛选具名/页链接保筛选/审计只记计数键）。首跑审计断言
  1红：detail 经脱敏为 query_keys:filtered_total，断言对齐
  后复跑全绿。本地实起 PORT=9187 health200 sellable=0、
  login200、未登录导出401。
边界：本地样本未部署，CSV导出不等于执行/提醒/实时已接/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 隐私导出包复验（骨架缺口6）
判定：本地导出包已有 content_sha256，但无复验入口，收包人
只能自己写脚本复算，包被篡改/截断/混入密钥字段无具名
判定。本件只补结构与哈希复验，不回显包内容、不接生产导出。
- privacy.py 17,170B 5cdcd63a…：verify_local_export_package
  核 ok/export_kind、七段闭集、密钥字段拦截、哈希格式与
  规范 JSON 复算；具名 privacy_export_package_invalid/
  sections_incomplete/secret_field_blocked/hash_missing/
  hash_mismatch，结果不带 owner_email 与包内容。
- app.py 778,816B 17e74c5f…（不新增文件、发布清单仍64件）：
  POST /cockpit/privacy/export-package/verify 管理员专属
  （隐私 POST 通用登录墙401）、坏 JSON 具名
  privacy_export_package_invalid_json、超2MB具名 too_large、
  审计只记 path:结果不记包文；隐私页加粘贴复验表单。
- verify.py 587,396B 5ec17bb2… 亲跑 1776/1776 exit=0
  （1769→1776，新增7项：复验过不回显/篡改具名/缺哈希与
  密钥字段具名/端点过不回显邮箱与哈希/坏JSON具名且审计
  不记包文/端点篡改400/页表单）。本地实起 PORT=9081
  health200 sellable=0、login200。
边界：本地样本未部署，verified 不等于生产导出已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 安全队列健康（骨架缺口6）
判定：安全待复核/申诉待裁此前只显计数，管理员看不出哪件
等最久、积压是否陈旧。本件只补只读队列年龄，不处置、
不裁申诉、不接正式鉴权。
- app.py 781,239B sha256 5cdd250a…（不新增文件、发布清单
  仍64件）：safety_queue_health 派生 pending_review/
  appeal_pending 各 total/oldest_age_seconds/stale_total
  （超7天604800秒）/age_unknown_total/state；无待处理
  named_empty_no_pending_review/named_empty_no_appeal_
  pending 具名空不编0，旧行无 created_at/appeal_at 计
  age_unknown 不编数。/api/cockpit/safety 带 queue_health，
  安全页加 queue_health 行同口径，enforced恒False。
- verify.py 589,785B c45d4089… 亲跑 1781/1781 exit=0
  （1776→1781，新增5项：空集具名/待复核最老陈旧未知/
  申诉最老陈旧/payload/页行）。本地实起 PORT=9191
  health200 sellable=0、login200。
边界：本地样本未部署，队列健康不等于处置/申诉裁决/正式
鉴权已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 对话领取租约续期（骨架缺口2）
判定：对话工人领取租约120秒，长答超时租约到期回pending，
另一工人可重复领取同一问题；此前无续期契约。本件只补
队列心跳续期，不接引擎、不编答案。
- skeleton_input.py 56,060B sha256 89d6050f…：renew_claim
  凭领取令牌续期（只存哈希不变），租约后半程才续、早心跳
  unchanged不消费，续期上限10次（QUEUE_MAX_CLAIM_RENEWALS）
  超限具名 dialogue_claim_renewal_limit 不延租，错令牌/租约
  已过期具名 dialogue_claim_not_found 不泄存在，写失败回滚
  具名；claim_renewals 落盘0600、旧文件无此字段兼容加载、
  新领取重置，status 带 max_claim_renewals。
- app.py 781,346B 37e16306…（不新增文件、发布清单仍64件）：
  底部输入页队列行加心跳续期口径（后半程才续/上限10次/
  错令牌具名），引擎未接线口径不变。
- verify.py 592,704B ea7e9110… 亲跑 1786/1786 exit=0
  （1781→1786，新增5项：错令牌与早心跳不变/续期延租防
  重复领取/上限具名后到期回pending/落盘重启令牌不存/
  页行）。首跑落盘样本时刻过旧被加载清扫过期，改真实
  时刻后全绿。本地实起 PORT=9193 health200 sellable=0、
  login200。
边界：本地样本未部署，续期不等于引擎已接线/上线，
answer恒None、engine_wired恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 管理员审计关键词搜索（骨架缺口6）
判定：审计此前只有事件/操作者精确筛选+时间范围，长链里
找一条记录靠逐页翻。本件只补关键词搜索，不接生产审计。
- app.py 782,101B 3b23a82d…（不新增文件、发布清单仍64件）：
  audit_list_data 加 q 大小写不敏感子串搜事件/详情/操作者
  （详情写入时已脱敏），超100字具名
  invalid_audit_search_query，payload 带 query，页表单+
  下一页+CSV导出链接保 q，页/API/CSV同口径，搜索词
  永不入审计链。
- verify.py 594,314B 9f4d5eb8… 亲跑 1792/1792 exit=0
  （1786→1792，新增6项：详情大小写不敏感命中/与精确
  筛选组合空结果/超长具名400/页表单与导出链接保q/
  CSV同口径/搜索词不入链；旧导出链接断言随 q 前置
  更新）。本地实起 PORT=9195 health200、login200。
边界：本地样本未部署，搜索不等于生产审计已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 会员列表管理员备注可见+筛选（骨架缺口6）
判定：管理员备注此前只在会员详情，列表看不出谁有备注、
也找不出待跟进的人。本件只补只读可见与筛选，不改备注
正文口径、不接生产用户数据。
- app.py 783,207B 8366cfc2…（不新增文件、发布清单仍64件）：
  note=with_note/without_note 闭集筛选页/API/CSV同口径、
  坏值具名 invalid_note 回400；行带 admin_note_present/
  admin_note_updated_at，filtered_summary 带 with_admin_note
  按筛选后全部行汇总；列表页加管理员备注列（有/无）与
  下拉、翻页/CSV链接保筛选；CSV加 admin_note_present 列。
  备注正文永不入列表/API/CSV/用户导出。
- verify.py 596,306B 5bcd1c2e… 亲跑 1798/1798 exit=0
  （1792→1798，新增6项：with筛选只显有无无正文/without
  排除/坏值具名400/页列下拉导出保筛选/CSV有无列无正文/
  清除后筛选空；旧 filters 断言随 note 键更新）。首跑
  1797/1798 旧断言未带 note，对齐后复跑全绿。本地实起
  PORT=9197 health200 sellable=0、login200。
边界：本地样本未部署，备注可见不等于生产用户数据/正式
鉴权已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 21面草稿登记统一改名（骨架缺口6）
判定：草稿标题打错此前只能撤回重登，正文与登记全丢；
管理页只有撤回无改名。本件只补统一改名，不接生产、
不执行、不叠面。
- app.py 787,881B bdda9c23…（不新增文件、发布清单仍64件）：
  DraftCollectionsStore.rename 按 title/name 精确匹配恰一件
  原地改身份字段、其它字段不动；未知集合/空新名/无变更/
  未找到/多件同名/新名已被占用具名拒绝不误改；落盘0600
  写失败回滚。POST /cockpit/drafts/rename 管理员专属未登录
  401、HTML 302回管理页、审计 draft_rename 只记集合与结果
  不记新旧标题；管理页逐件改名表单（同名歧义无按钮不变）。
- verify.py 600,493B 54ef68ec… 亲跑 1804/1804 exit=0
  （1798→1804，新增6项：登录墙/页表单无正文/具名拒绝
  不误改/HTML改名正文保留旧名消失/审计脱敏标题/落盘
  重启0600）。本地实起 PORT=9199 health200 sellable=0、
  login200。
边界：本地样本未部署，改名不等于各面生产接线/执行/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 21面草稿同名多件按序号处置（骨架缺口6）
判定：同名多件此前撤回/改名都具名 ambiguous 拒绝、管理页
无按钮，管理员无任何处置路、标题永久占位。本件只补按
登记顺序序号精确选一件，不接生产、不执行、不叠面。
- app.py 791,042B 135f04f6…（不新增文件、发布清单仍64件）：
  withdraw/rename 加 occurrence（登记顺序1起），无序号多件
  仍 draft_identity_ambiguous 不误删，坏序号具名
  draft_occurrence_invalid、越界具名
  draft_occurrence_out_of_range 带 matches；payload 身份带
  occurrences/disambiguable，管理页同名行逐件撤回/改名
  表单（正文不入页），端点收 occurrence，审计只记集合与
  结果不记标题，落盘0600写失败回滚不变。
- verify.py 604,601B fac0d9d4… 亲跑 1810/1810 exit=0
  （1804→1810，新增6项：payload/页逐件表单无正文/具名拒绝
  不误改/改名第2件正文保留第1件不动/撤回第1件改名件保留/
  审计脱敏标题/落盘重启0600）。本地实起 PORT=9201
  health200 sellable=0、login200。
边界：本地样本未部署，序号处置不等于各面生产接线/执行/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP负责人工作量汇总（骨架缺口6）
判定：ERP汇总此前只有全量计数，管理员派活前看不出谁手上
积压/逾期多少。本件只补只读按负责人计数，不执行、不提醒、
不接实时、不叠面。
- app.py 793,092B 832ecbed…（不新增文件、发布清单仍64件）：
  _erp_assignee_workload 闭集三人+未指派桶逐桶
  open/draft/confirmed/cancelled/overdue/due_soon/
  no_due_date，已取消不计待办单列，逾期/临期/无期限与
  erp_due_view 同口径，各桶 open 之和=草稿+已确认闭合；
  payload 带 assignee_workload（全量）+
  filtered_assignee_workload（筛选后）+
  workload_is_execution=False，ERP页加负责人工作量行
  同口径（未指派桶中文标签）。
- verify.py 606,720B d27bbf76… 亲跑 1816/1816 exit=0
  （1810→1816，新增6项：逾期入桶/计数闭合/筛选口径/
  取消不计待办/API/页行；首跑页行未指派英文标签1红，
  改中文后复跑全绿）。本地实起 PORT=9203
  health200 sellable=0、login200。
边界：本地样本未部署，工作量计数不等于执行/提醒/实时
已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 2026-12-29 账号待处理三队列健康汇总（骨架缺口6）

注册未验证/已验证待放行（同店按状态拆分不双计）/密码找回三队列此前只逐行列表，管理员看不出积压年龄与临期。新增 `account_pending_queue_health`：逐队列 total/oldest_age_seconds/age_unknown_total/expiring_within_24h_total/具名空，只计数不给身份（identities_included=False）；已验证无 TTL 清扫，临期具名 None + named_no_ttl_prune_for_verified 不编数。注册/邮箱验证/找回三 payload 仅管理员（include_pending）带 account_queue_health，公开面恒 None 不泄计数；注册管理员页加汇总行。只读不放行/不驳回/不发信，email_sent/account_created 恒 False。verify 1816→1822/1822 exit=0（增量无身份/临期口径/公开None/管理员API/页行/清理恢复基线；首跑2红因找回只认已有账号+管理员页路径，修正后全绿）。本地样本未部署，sellable=0、charging=false、purchasable=false、price=null，生产六闸0/6，真数0/118未翻。

## 2026-12-29 21面草稿登记 CSV 导出（骨架缺口6）
判定：草稿管理页已有搜索/筛选/撤回/改名，唯独无整表
导出，管理员只能逐件抄。本件只补本地样本导出，不接
生产、不执行、不叠面。
- app.py 799,521B b1826b7f…（不新增文件、发布清单仍64件）：
  drafts_csv_bytes 与 drafts_payload 筛选同口径，只导身份
  清单（collection/identity/matches/ambiguous/withdrawable/
  occurrences/件数上限/无身份数/identity_state 与
  sample/deployed/sellable/charging/applied/
  production_connected 明标），正文其它字段永不入，
  无 title/name 具名一行 named_empty_no_title_or_name
  不编身份，公式注入引号前缀；GET /cockpit/drafts/
  export.csv 管理员专属未登录401、坏筛选具名400、附件
  drafts-sample.csv、审计 export_drafts_csv 只记
  query_keys:filtered_record_total 不记标题/搜索词；
  管理页导出链接保 q/collection 筛选。
- verify.py 611,073B 0c817d74… 亲跑 1828/1828 exit=0
  （1822→1828，新增6项：登录墙/筛选行无正文公式注入
  前缀/无身份具名行/坏集合具名/页链接保筛选/审计只记
  计数）。本地实起 PORT=9207 health200 sellable=0、
  login200、未登录导出401。
边界：本地样本未部署，CSV导出不等于各面生产接线/执行/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 对话队列按主人公平轮转领取（骨架缺口2）
判定：领取此前全局先到先得，单主人先灌100件待处理，
后来主人的首问要排在100件之后才被工人领取；每主人
上限只防填满全局、不防领取饿死。本件只补公平领取序，
不接引擎、不编答案、不叠面。
- skeleton_input.py 57,492B 488f1a7a…：claim_next 按
  主人活跃名次轮转——pending+claimed 逐主人按创建时间
  编名次（领取中占名次），低名次先领、同名次先到先得；
  旧无主行逐件自成一桶不互相堵。领取回执带
  owner_active_rank 与 claim_order，status 带 claim_order
  与 pending_owners_total（只计数不给身份）。
- app.py 799,671B 577465c6…（不新增文件、发布清单仍64件）：
  底部输入页队列行加公平轮转口径同 status。
- verify.py 612,700B 38c610c0… 亲跑 1834/1834 exit=0
  （1828→1834，新增6项：status序与主人计数/最老名次0
  先领/后来主人首问越过积压/积压名次1续领/领取中占
  名次/页口径）。本地实起 PORT=9209 health200
  sellable=0、login200。
边界：本地样本未部署，公平领取不等于引擎已接线/上线，
answer恒None、engine_wired恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单克隆为新草稿（骨架缺口6）
判定：周期单此前只能手工重拟五字段，部门/优先级/档位/
实时分级易抄错。本件只补本地样本克隆，不执行、不提醒、
不接实时、不叠面。
- app.py 803,998B 76880ead…（不新增文件、发布清单仍64件）：
  clone_erp_ticket 复制部门/优先级/档位/实时分级+负责人
  （闭集内），状态回draft、期限/备注/确认/取消痕迹全清、
  新编号走高水位计数器、source_ticket_id/cloned_by/at
  留源引用；空新名自动「（副本）」递增、显式重名/超200字/
  未知/坏状态/源字段坏具名拒绝不创建。POST
  /cockpit/erp/clone 管理员专属未登录401、HTML 302回页、
  审计 erp_ticket_clone 只记源编号与结果不记标题；ERP页
  逐件克隆表单（新标题可空）。
- verify.py 615,320B 14d0097d… 亲跑 1841/1841 exit=0
  （1834→1841，新增7项：登录墙/克隆清生命周期/自动标题
  递增/具名拒绝不创建/端点显式标题/审计只记编号/页表单；
  首跑旧页文案断言1红对齐后复跑全绿）。本地实起
  PORT=9211 health200 sellable=0、login200。
边界：本地样本未部署，克隆不等于确认/执行/提醒/实时已接/
上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 两内部群消息跨群转发（骨架缺口6）
判定：日常/开发两群讨论此前只能手工复制重发，出处与
原发送者全丢、易抄错。本件只补本地样本跨群转发，
不接实时、不叠面。
- app.py 811,826B 65a4e4eb…（不新增文件、发布清单仍64件）：
  GroupMessageStore.forward 日常↔开发复制正文、副本发送者
  为转发人、forwarded_from{group_id,message_id,sender}+
  forwarded_by/at 留出处落盘0600（加载闭集校验、写失败
  回滚）；同源同目标重复转发具名 duplicate 不重复落账、
  副本已撤回具名不复活、源已撤回/未知/同群/坏id/未知群
  具名拒绝；隐私 purge 原发送者连带清转发副本正文不泄。
  POST /cockpit/groups/{id}/messages/forward 管理员专属
  未登录401、HTML 302回页、审计只记源>目标与结果不记
  正文；群页逐条「转发到另一群」按钮、副本显转发出处。
- verify.py 617,774B badfbe1d… 亲跑 1849/1849 exit=0
  （1841→1849，新增8项：登录墙/复制出处/重复不落账/
  具名拒绝/副本撤回不复活/源撤回拒绝/页按钮/审计无正文；
  首跑页断言1红因副本已撤回不显出处标，修正后复跑全绿）。
  另亲验落盘重读出处保留0600、purge原发送者清副本；
  本地实起 PORT=9213 health200 sellable=0、login200。
边界：本地样本未部署，转发不等于实时已接/上线，
realtime恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 两内部群消息本人收藏（骨架缺口6）
判定：置顶是全群共享，收藏记忆类在但成员无本人收藏，
重要消息只能靠置顶占全群或搜索重找。本件只补本地样本
本人收藏，不接实时、不叠面。
- app.py 822,308B 50e40e6f…（不新增文件、发布清单仍64件）：
  GroupMessageStore.bookmarks/set_bookmark 每成员一份
  （上限200件/人/群），落盘升 v3（v1/v2 旧文件兼容加载、
  0600、写失败回滚）；收藏/取消收藏幂等 unchanged、已撤回
  新收藏具名拒绝、已撤回收藏可取消清理、未知/坏id/未知群/
  非成员/闭集外动作具名拒绝；payload bookmarks_own 实时
  解析、已撤回只显状态原文不泄、他人收藏不入本人清单。
  POST /cockpit/groups/{id}/messages/bookmark 管理员专属
  未登录401、HTML 302回页、审计只记群/动作/结果不记正文；
  群页逐条收藏/取消收藏按钮+「我的收藏」本人清单。
  隐私导出带 bookmarks_own_total 只计数，本地删除 purge
  连带清本人收藏并带 group_bookmarks_removed 计数。
- verify.py 621,861B 387f3afe… 亲跑 1857/1857 exit=0
  （1849→1857，新增8项：登录墙/本人隔离幂等/具名拒绝/
  已撤回不泄原文/取消清理/页按钮与本人清单/审计无正文/
  落盘v3+purge0600；首跑页断言1红因搜索已撤回不命中，
  改新消息真查后复跑全绿）。本地实起 PORT=9215
  health200 sellable=0、login200。
边界：本地样本未部署，收藏不等于实时已接/上线，
realtime恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 安全案件优先级分诊（骨架缺口6）
判定：安全队列只有积压年龄，待复核无分诊序，紧急件只能
按登记序排。本件只补本地样本优先级排序，不处置、不裁决、
不接正式鉴权、不叠面。
- app.py 827,136B 99901786…（不新增文件、发布清单仍64件）：
  SAFETY_PRIORITIES 闭集 low/normal/high/urgent，未设默认
  normal 派生不落字段旧文件兼容；pending 按 urgent 先、
  同级先登记先排序，priority_summary 待复核逐级计数；
  POST /cockpit/safety/cases/priority 管理员专属未登录401，
  闭集外/未知/已撤回具名拒绝、同级 unchanged，落盘0600
  写失败回滚，审计只记优先级/结果不记标题；安全页待复核表
  加 priority 列+汇总行+逐件表单口径，payload 带
  priorities/priority_summary/priority_order，
  priority_is_enforcement 恒 False。
- verify.py 625,209B 720163ef… 亲跑 1865/1865 exit=0
  （1857→1865，新增8项：登录墙/urgent先于low+汇总增量/
  unchanged与具名拒绝/已撤回具名/端点管理员/页表单汇总/
  审计脱敏标题/落盘重启0600）。本地实起 PORT=9217
  health200 sellable=0、login200。
边界：本地样本未部署，分诊不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned 恒 False，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全案件复核负责人指派（骨架缺口6）
判定：安全队列已有优先级分诊序，但无复核负责人，
urgent 件无人认领只能靠口头。本件只补本地样本指派，
不处置、不裁申诉、不接正式鉴权、不叠面。
- app.py 832,717B 62facebc…（不新增文件、发布清单仍64件）：
  SAFETY_REVIEWERS 闭集掌舵人/DeepRhys/六弟，未指派派生
  None 不落字段旧文件兼容；pending 指派/改派/取消指派
  (unassigned)，reviewer_summary 逐人+unassigned 计数，
  urgent_unassigned_total 单独计数紧急无主；闭集外/未知/
  已撤回/已复核具名拒绝、同人 unchanged，落盘0600写失败
  回滚、加载校验 reviewer/reviewer_at 成对闭集，审计只记
  负责人/结果不记标题；安全页待复核表加 reviewer 列+
  汇总行+表单，payload 带 reviewers/reviewer_summary/
  urgent_unassigned_total，reviewer_is_enforcement 恒 False。
- verify.py 628,903B 974977fb… 亲跑 1874/1874 exit=0
  （1865→1874，新增9项：登录墙/urgent认领计数/unchanged
  与具名拒绝/已复核不可指派/已撤回具名/端点取消指派/
  页表单汇总/审计脱敏标题/落盘重启0600；首跑2红为测试
  请求中文未编码与 cookie 变量名，修正后复跑全绿）。
  本地实起 PORT=9219 health200 sellable=0、login200。
边界：本地样本未部署，指派不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned 恒 False，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全待复核筛选（骨架缺口6）
判定：安全队列已有优先级分诊序与复核负责人，但管理员
无法只看 urgent/本人认领/某类别队列。本件只补本地样本
闭集筛选，不处置、不裁申诉、不接正式鉴权、不叠面。
- app.py 836,098B b9d4b5a6…（不新增文件、发布清单仍64件）：
  safety_pending_filter 按 priority/reviewer（含
  unassigned 未指派桶）/category/kind 四闭集组合筛选，
  坏值具名 invalid_safety_filter_* 页/API 同回400；
  payload 带 filters/filtered_cases/filtered_total/
  filter_error，filter_is_enforcement 恒 False，全量
  cases/pending_total 不变；安全页待复核表显筛选后行+
  filtered_total 与筛选表单保值。
- verify.py 631,646B 2824cfe4… 亲跑 1881/1881 exit=0
  （1874→1881，新增7项：组合精确/未指派桶/四坏值具名/
  API同口径/API坏值400/页表单筛选/页坏值400）。
  本地实起 PORT=9221 health200 sellable=0、login200、
  未登录安全页401。
边界：本地样本未部署，筛选不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned 恒 False，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全待复核 CSV 导出（骨架缺口6）
判定：安全队列已有优先级分诊、复核负责人与四闭集筛选，
但筛选后无整表导出，管理员只能逐件抄。本件只补本地样本
导出，不处置、不裁申诉、不接正式鉴权、不叠面。
- app.py 838,507B 160de646…（不新增文件、发布清单仍64件）：
  safety_csv_bytes 与 safety_pending_filter 同口径导出筛选后
  全部待复核行（分诊序），列闭集含 case_id/标题/类别/种类/
  状态/优先级/负责人/登记时刻与 enforced/account_actioned/
  sample_data/deployed/sellable/charging 明标，公式注入
  单元格引号前缀；GET /cockpit/safety/export.csv 管理员
  专属未登录401、坏筛选具名400、附件 safety-sample.csv、
  审计 export_safety_csv 只记 query_keys:filtered_total
  不记标题；安全页导出链接保 priority/reviewer/category/
  kind 筛选。
- verify.py 633,540B c287c35a… 亲跑 1887/1887 exit=0
  （1881→1887，新增6项：登录墙/筛选行明标/公式注入前缀/
  坏筛选具名/页链接保筛选/审计只记计数）。
  本地实起 PORT=9223 health200 sellable=0、login200、
  未登录导出401。
边界：本地样本未部署，CSV导出不等于处置/申诉裁决/正式
鉴权已接/上线，enforced/account_actioned 恒 False，生产
六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群提及我的未读清单（骨架缺口6）
判定：提及未读此前只有计数，掌舵人看不出哪几条@了自己、
只能搜索重找。本件只补本地样本只读清单，不接提及通知/
实时、不叠面。
- app.py 840,525B 407411ad…（不新增文件、发布清单仍64件）：
  GroupMessageStore.mentioned_unread 按已读游标派生掌舵人
  提及未读，最旧先看、上限50条带 total/returned_count/
  has_more，自己消息与已撤回不入（与 mentioned_unread_count
  同口径），无提及具名 named_empty_no_mentioned_unread 不编数；
  groups_payload 每群带 mentioned_unread_own，群页加
  「提及我的未读（掌舵人）」清单，mention_notification_wired
  恒 False。
- verify.py 635,943B ce5aecb5… 亲跑 1893/1893 exit=0
  （1887→1893，新增6项：具名空/增量自己与他人提及排除/
  最旧先序/页清单/API同口径/撤回编辑清清单）。
  本地实起 PORT=9225 health200 sellable=0、login200。
边界：本地样本未部署，清单不等于提及通知/实时已接/上线，
realtime 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP工单前置依赖（骨架缺口6）
判定：工单此前无先后关系，前置未确认后置也可确认，顺序靠口头。
做了：depends_on 只 draft 可设/改/清、自依赖/未知/已取消前置/
成环/无变更具名拒绝、dependency_view 派生 none/confirmed/
blocked_draft/blocked_cancelled/missing、confirm 闸前置未确认
具名 erp_ticket_dependency_not_confirmed 不确认、summary 带
blocked_by_dependency、克隆清依赖、页前置依赖列+draft 表单、
POST /cockpit/erp/dependency 管理员专属审计只记编号结果。
亲跑：verify 1902/1902 exit=0（1893→1902 新增9项）。
边界：本地样本未部署，依赖不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP依赖筛选+CSV依赖列（骨架缺口6）
判定：前置依赖已落地，但被堵后置单无法成集列出/导出，CSV
也漏依赖列，管理员只能逐件看。
做了：app.py 848,044B 65e193b8…（不新增文件、发布清单仍64件）：
dependency 闭集筛选 none/confirmed/blocked（聚合
blocked_draft/blocked_cancelled/missing）/三精确态，坏值具名
invalid_erp_filter_dependency 页/API/CSV 同回400，filters/
filter_options 带 dependency，ERP页依赖下拉+导出链接保筛选；
CSV 加 depends_on/dependency_state/dependency_confirmable 列。
亲跑：verify.py 640,829B 609c88c5… 1909/1909 exit=0
（1902→1909 新增7项：blocked聚合/精确与none/坏值具名/API/
页链接保筛选/CSV列/CSV坏值400；首跑5红因测试关键词非标题
子串，修正后全绿）。
边界：本地样本未部署，筛选/导出不等于执行/提醒/实时已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP已确认退回草稿（骨架缺口6）
判定：误确认此前只能取消终局或克隆新单，原单编号/备注/
负责人/期限全断；且退回前置单会让已确认下游链断裂。
做了：app.py 851,240B 46433015…（不新增文件、发布清单仍64件）：
reopen_erp_ticket confirmed→draft 清确认痕迹留
reopen_reason/by/at/count（原因闭集 mistaken_confirm/
needs_edit/dependency_changed/superseded），保留编号/备注/
负责人/期限/依赖，可再编辑再确认；下游已确认依赖本单具名
erp_ticket_has_confirmed_downstream 拒绝防链断，下游草稿
自然转 blocked_draft；draft/cancelled/未知/坏原因具名拒绝
不复活。POST /cockpit/erp/reopen 管理员专属未登录401、
HTML 302回页、审计 erp_ticket_reopen 只记编号结果不记标题；
ERP页已确认行加退回草稿表单。
亲跑：verify.py 643,648B ac6749d7… 1917/1917 exit=0
（1909→1917 新增8项：登录墙/draft坏原因未知具名/下游已确认
守卫/端点清确认保上下文/前置退回下游转blocked/页表单/审计
只记编号/已取消具名不复活；首跑 cookie 变量名1处修正后
全绿）。本地实起 PORT=9231 health200 sellable=0、login200。
边界：本地样本未部署，退回不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群本人消息草稿（骨架缺口6）
判定：群输入此前刷新/切群即丢已打文字，无草稿。本件只补
本地样本本人草稿，不发送、不接实时：每成员每群一份
（上限2000字），落盘升v4（v1/v2/v3旧文件兼容加载、0600、
写失败回滚），空文清除、同文unchanged不重写、超长/未知群/
非成员具名拒绝；payload draft_own+draft_scope本人专属，
他人草稿不入本人面，群页发送框预填+保存/清除草稿表单，
POST /cockpit/groups/{id}/messages/draft 管理员专属未登录
401、审计只记群与结果不记草稿正文；发送同文自动清草稿
（draft_cleared），回复异文不误清；隐私本地删除 purge
连带清本人草稿带 group_drafts_removed 计数。
亲跑：verify.py 646,890B 1462935d… 1926/1926 exit=0
（1917→1926 新增9项：登录墙/具名空/本人隔离未发送/
unchanged超长未知具名/页预填表单/API同口径/发送清草稿/
端点审计无正文/落盘v4+purge0600；首跑 set_draft 持锁调
draft_own 死锁卡住，改内联具名空后复跑全绿，旧收藏
v3断言随升版改v4）。本地实起 PORT=9233 health200
sellable=0、login200。
边界：本地样本未部署，草稿不等于已发送/实时已接/上线，
realtime恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 对话终态主人确认清除（骨架缺口2）
判定：失败/过期终态已主人可见，但清不掉，清单只增不减
直到墓碑淘汰。本件只补主人确认清除，不接引擎、不编答案：
dismiss_terminal 只认本人 failed/expired 转 dismissed 墓碑，
哈希与幂等记录保留、同键重发认 duplicate 不复活、原文
恒清；他人/未知具名 dialogue_not_found 不泄存在、坏 id
具名、pending/claimed/completed 具名
dialogue_state_not_dismissable 不误清、重复清除 unchanged；
status 带 dismissed_total，落盘0600写失败回滚、旧文件
兼容加载。POST /cockpit/skeleton/input-dismiss-terminal
管理员专属未登录401、审计只记 previous_state 不记原文；
底部输入页终态逐件「知道了清除终态」表单、队列行显
已清终态数。
亲跑：verify.py 650,592B 8d4a8788… 1935/1935 exit=0
（1926→1935 新增9项：登录墙/过期前置/他人不泄坏id具名/
待处理具名/页表单无原文/端点清除清单/同键不复活重复
unchanged/审计只记状态/落盘重启0600）。本地实起
PORT=9235 health200 sellable=0、login200。
边界：本地样本未部署，清除终态不等于引擎已接线/上线，
answer 恒 None、engine_wired 恒 False，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 两内部群话题串视图（骨架缺口6）
判定：群回复此前只有引用预览，看不出哪条消息被谁回复、
回复串只能搜索重找。本件只补本地样本直接回复串，不接实时：
store.thread 直接回复最旧先看上限200、嵌套回复只计数
reply_count、已撤回回复/原消息具名状态原文不泄、无回复
named_empty_no_replies、未知原消息具名
group_message_not_found、坏参数 invalid_thread_params；
groups_payload thread_group/thread_of、每行 reply_count，
群页「话题串（N条回复）」链接+话题串区+关闭链接，API
thread_scope=direct_replies_only_not_realtime 同口径。
亲跑：verify.py 654,178B 8649c565… 1944/1944 exit=0
（1935→1944 新增9项：直接回复最旧先/行 reply_count/坏参数
具名/原消息不存在具名/页区链接/API同口径/撤回回复不泄/
撤回原消息不泄/全撤回具名空）。app.py 866,709B
a84569e8…（不新增文件、发布清单仍64件）。本地实起
PORT=9237 health200 sellable=0、login200。
边界：本地样本未部署，话题串不等于实时已接/上线，
realtime恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP优先级/部门筛选（骨架缺口6）
判定：优先级/部门建单即有字段、页表也显两列，但筛选只有
状态/负责人/期限/依赖/关键词，urgent单、某部门单只能
关键词碰运气。本件只补本地样本闭集精确筛选，不执行、
不提醒、不接实时。
做了什么：erp_payload 加 priority/department 两参，闭集
ERP_PRIORITIES/ERP_DEPARTMENTS 精确匹配、与既有筛选组合，
坏值具名 invalid_erp_filter_priority/department 页/API/CSV
同回400；filters/filter_options 带两项；ERP页加优先级/
部门下拉、导出链接保筛选；三处路由（页/API/CSV）同口径。
亲跑：verify.py 656,957B 083e5147… 1952/1952 exit=0
（1944→1952 新增8项：优先级精确/部门精确/组合/双坏值
具名/API同口径/页下拉链接保筛选/CSV同口径/CSV坏值400）。
app.py 868,341B 4f7211d2…（不新增文件、发布清单仍64件）。
本地实起 PORT=9239 health200 sellable=0、login200、
ERP API未登录401。
边界：本地样本未部署，筛选不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

ERP工单闭集标签（2026-12-29，骨架验收具名缺口6）：此前只有
部门/优先级/负责人三维度，跨部门阻塞/待核实/周期单成不了集。
ERP_TAGS闭集阻塞/待核实/周期单/跨系统/需亲看、每单至多3个，
扩集须主席落字；draft/confirmed可设/改/清、已取消具名
erp_ticket_state_not_taggable、闭集外/重复/超上限具名拒绝不落盘、
同集unchanged、坏标签派生只认闭集内并具名计数；tag筛选含
untagged无标签桶与既有筛选组合、坏值具名invalid_erp_filter_tag
页/API/CSV同口径，payload带tag_counts/untagged_total，CSV加tags
列，克隆复制标签清依赖，页加标签列/筛选下拉/逐件设标签表单/
计数行、导出链接保tag；POST /cockpit/erp/tags管理员专属，
审计只记编号/结果/标签数。verify 1963/1963 exit=0（1952→1963，
新增11项），本地实起PORT=9241 health200 sellable=0、login200。
边界：本地样本未部署，标签只分类不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全待复核期限（骨架缺口6）
判定：安全队列已有优先级分诊与复核负责人，但无复核期限，
urgent 件何时到期只能靠口头。本件只补本地样本期限登记，
不处置、不裁申诉、不接正式鉴权。
做了什么：app.py 880,562B sha256 273ac82f…（不新增文件、
发布清单仍64件）：pending 可设/改/清 review_due_date
（ISO 日期严格校验、坏日期具名 invalid_safety_due_date、
已复核具名 safety_case_not_due_settable、已撤回/未知具名、
同值 unchanged、落盘0600写失败回滚、旧文件兼容加载）；
due_view 派生 no_due_date/overdue/due_today/due_soon（3天内）/
scheduled，坏日期具名 invalid_due_date 不编数；payload 带
due_states/due_summary（五态计数闭合=pending_total）/
due_is_enforcement=False，待复核行带 due_view；安全页加
review_due_date 列+due_summary 行+设期限表单，CSV 加
review_due_date/due_state 列；POST
/cockpit/safety/cases/due-date 管理员专属未登录401、审计
safety_case_due_date 只记日期/结果不记标题。
亲跑：verify.py 664,244B 5174cc29… 1973/1973 exit=0
（1963→1973，新增10项：登录墙/设逾期/具名拒绝与坏日期派生/
payload汇总闭合/端点临期审计无标题/页列表单/CSV列/清除具名空/
落盘重读0600/已复核不可设）。本地实起 PORT=9243
health200 sellable=0、login200。
边界：本地样本未部署，期限不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned 恒 False，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 安全待复核期限筛选（骨架缺口6）
判定：复核期限刚落地，但逾期/临期/无期限队列无法成集列出，
CSV 也不能按期限导出。本件只补本地样本闭集筛选，
不处置、不裁申诉、不接正式鉴权。
app.py 881,119B f9d4fb98…（不新增文件、发布清单仍64件）：
SAFETY_FILTER_DUE 五态+invalid_due_date 闭集，
safety_pending_filter 加 due 与优先级/负责人/类别/种类组合，
坏值具名 invalid_safety_filter_due 页/API/CSV 同回400；
payload 带 filter_due_states；安全页加 due 输入、导出链接保 due。
亲跑：verify.py 666,704B 2dee4438… 1981/1981 exit=0
（1973→1981，新增8项：逾期筛选/无期限组合/坏值具名/API/
API坏值400/页链接保筛选/CSV/CSV坏值400）。
本地实起 PORT=9245 health200 sellable=0、login200。
边界：本地样本未部署，筛选不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned 恒 False，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP工单子任务清单（骨架缺口6）
判定：工单此前只有整单状态与进度备注，拆解步骤/完成进度
无处登记，确认前看不出还差几步。本件只补本地样本清单
登记，不执行、不提醒、不接实时。
app.py 891,286B b7b3cc15…（不新增文件、发布清单仍64件）：
每单至多20项、标题至多100字，add/done/undone/remove闭集，
draft/confirmed可改、已取消具名拒绝不复活，重复标题/超上限/
未知项/坏动作具名不落盘、同态unchanged；checklist_view派生
total/done/open/progress_percent（无项具名空、百分比None不编数、
坏项具名计数），payload行带checklist_view、summary带清单计数、
关键词搜索含子任务标题；克隆复制标题完成态全重置；ERP页加
子任务清单列+逐件加/标完成/取消完成/删表单+计数行，CSV加
checklist五列（[x]/[ ]标题）；POST /cockpit/erp/checklist
管理员专属未登录401、审计erp_ticket_checklist只记编号/动作/
结果/总数不记标题。
亲跑：verify.py 671,233B 25bcd329… 1991/1991 exit=0
（1981→1991，新增10项：登录墙/加项进度/具名拒绝/完成
unchanged/端点审计无标题/payload搜索汇总/页列表单/CSV列/
克隆重置/删除与已取消具名；首跑旧search_fields断言1红
对齐后复跑全绿）。
本地实起 PORT=9247 health200 sellable=0、login200。
边界：本地样本未部署，清单完成不等于执行/提醒/实时已接/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP子任务清单筛选（骨架缺口6）

判定：子任务清单已登记进度，但未完成/全完成/无清单工单
无法成集列出或导出，管理员只能逐件看。本件只补本地样本
闭集筛选，不执行、不提醒、不接实时。

app.py 892,714B f306745a…（不新增文件、发布清单仍64件）：
checklist 闭集 no_checklist/in_progress/all_done 照
checklist_view.state（no_checklist 对应具名空
named_empty_no_checklist），与既有筛选组合，坏值具名
invalid_erp_filter_checklist 页/API/CSV同400；payload 带
checklist_counts 三态计数闭合=全量工单数，ERP页加子任务
下拉、导出链接保 checklist。
亲跑：verify.py 673,964B c05300b6… 1999/1999 exit=0
（1991→1999，新增8项：in_progress精确+计数闭合/all_done
与no_checklist/坏值具名/API同口径/API坏值400/页链接保
筛选/CSV/CSV坏值400）。
本地实起 PORT=9249 health200 sellable=0、login200。
边界：本地样本未部署，筛选不等于执行/提醒/实时已接/
上线，生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 2026-12-29 ERP子任务未完成确认闸（骨架缺口6）

判定：子任务清单已登记进度，但未完成仍可直接人工确认，
半自动链看不出还差几步、无覆写留痕。本件只补本地样本
确认闸，不执行、不提醒、不接实时。

app.py（不新增文件、发布清单仍64件）：confirm_erp_ticket
子任务 open/坏项>0 时具名 erp_ticket_checklist_incomplete
拦截带 total/done/open/invalid 计数不确认；显式覆写原因
闭集 steps_after_confirm/checklist_not_required/urgent_confirm
才放行，坏原因具名 unknown_erp_checklist_override_reason，
覆写落 checklist_override_reason/by/at+open/invalid_at_confirm
留痕，退回草稿清覆写痕；无清单/全完成照常确认
checklist_override_applied=False。ERP页确认表单加覆写下拉
（默认不覆写），端点收 checklist_override_reason，审计
只记编号/结果/override 布尔不记标题。
亲跑：verify 2006/2006 exit=0（1999→2006，新增7项：
闸拦截不确认/坏覆写具名/登录墙/页下拉/覆写端点审计/
退回清覆写/全完成无覆写确认）。首跑断言插入变量名
对齐后复跑全绿，登记后复跑仍全绿。
本地实起 PORT=9251 health200 sellable=0、login200。
边界：本地样本未部署，确认闸/覆写不等于执行/提醒/实时
已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## ERP工单历史时间线（2026-12-29补，骨架缺口6）
判定：确认/退回/取消/编辑/指派/期限/备注/子任务完成痕迹
散在各字段，接手人看不出先后。erp_history_view 只读派生：
照现有时间戳排序，重复动作字段明标 last_only，坏时间戳
跳过不编，旧单无创建时间具名 incomplete（complete恒
False、incomplete_reason=no_created_at_or_full_event_log），
无痕迹具名 named_empty_no_history；payload 每行带
history_view、ERP页加历史时间线列、CSV加 history_total/
history 列。不新增文件、发布清单仍64件。verify 2012/2012
exit=0（2006→2012，新增6项；首跑同秒排序断言1红，改
同秒先后不可知诚实断言后全绿）。
边界：本地样本未部署，历史派生不等于完整事件日志/执行/
提醒/实时已接/上线，生产六闸仍0/6、deploy_allowed恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## ERP工单排序（2026-12-29补，骨架缺口6）
判定：筛选后仍按登记序，urgent/逾期单排不前。ERP_SORTS
闭集 registered（默认登记序不变）/priority（urgent先、
同级登记序）/due（逾期先、无期限/坏日期/已取消垫后），
坏值具名 invalid_erp_sort 页/API/CSV同400；payload带
sort/filter_options.sorts、sort_is_execution恒False，页加
排序下拉、导出链接保sort，CSV同序。不新增文件、发布清单
仍64件。verify 2020/2020 exit=0（2012→2020，新增8项）。
边界：本地样本未部署，排序不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## ERP工单分页（2026-12-29补，骨架缺口6）
判定：筛选/排序后全量渲染，工单多时页/API一次全吐。
erp_payload补limit(1-200)/offset(>=0) opt-in分页，默认
不传=全量兼容旧口径，坏值具名invalid_erp_pagination
页/API同400；payload带pagination（returned/filtered/
has_more/next_offset/prev_offset、pagination_is_execution
恒False），filtered_summary/workload仍按全筛选集算不随
页变，CSV仍导出筛选后全部行不随分页截断；页加每页/偏移
输入与上/下一页链接保筛选。不新增文件、发布清单仍64件。
verify 2028/2028 exit=0（2020→2028，新增8项；首跑HTTP
四项红因测试cookie变量取错，修正后全绿）。
边界：本地样本未部署，分页不等于执行/提醒/实时已接/上线，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 安全待复核关键词搜索（2026-12-29，骨架缺口6）
判定：五闭集筛选已齐，但找一件靠逐页翻。本件只补本地样本
关键词搜索，不处置、不裁申诉、不接正式鉴权。
- app.py：safety_pending_filter 加 q，大小写不敏感子串搜
  标题/编号/类别/种类/负责人，与优先级/负责人/类别/种类/
  期限闭集组合；超100字具名 invalid_safety_search_query
  页/API/CSV同回400；payload 带 search_query/search_fields/
  search_is_enforcement=False；安全页加 q 输入、导出链接保 q；
  导出审计只记计数，搜索词永不入审计。不新增文件、发布
  清单仍64件。
- verify 2036/2036 exit=0（2028→2036，新增8项：标题大小写
  不敏感/组合筛选/超长具名/API同口径/API坏值400/页表单
  链接保q/CSV同口径/审计无搜索词）。
边界：本地样本未部署，搜索不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned恒False，生产六闸仍
0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 安全待复核分页（2026-12-29，骨架缺口6）
判定：案件上限1000件，筛选/搜索后页/API仍全量渲染。本件只补
本地样本分页，不处置、不裁申诉、不接正式鉴权。
- app.py：safety_pending_filter 解析 limit(1-200)/offset(>=0)
  opt-in 分页，默认不传=全量兼容旧口径，坏值具名
  invalid_safety_pagination 页/API同400；payload
  filtered_cases 切片、filtered_total 仍全筛选数、pagination
  带 returned/has_more/next/prev_offset 与
  pagination_is_enforcement=False；安全页加每页/偏移输入与
  上/下一页链接保筛选；CSV忽略分页参数导出筛选后全部。
  不新增文件、发布清单仍64件。
- verify 2044/2044 exit=0（2036→2044，新增8项：首页/次页/
  默认全量/坏值具名/API/API坏值400/页下一页链接/CSV全部；
  首跑探针标题与搜索词不匹配修正后全绿）。
边界：本地样本未部署，分页不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned恒False，生产六闸仍
0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 安全待复核批量指派负责人（2026-12-29，骨架缺口6）
判定：筛选/分诊/负责人已齐，但筛选后队列只能逐件指派、易漏。
本件只补本地样本批量认领，不处置、不裁申诉、不接正式鉴权。
- app.py：SafetyCaseStore.set_reviewer_bulk 全有全无（至多50件，
  空/重复标题/超上限/闭集外负责人具名拒绝；任一件未知/已撤回/
  非待复核整批具名 safety_bulk_invalid_cases 带 invalid 清单、
  applied_total=0 不半批生效；同人计 unchanged、写失败整批
  回滚、落盘0600）；POST /cockpit/safety/cases/reviewer-bulk
  管理员专属未登录401，titles 每行一件（亦收重复 title 字段），
  审计 safety_case_reviewer_bulk 只记负责人与 changed/unchanged
  计数不记标题；安全页加批量表单与 bulk_reviewer_max=50/
  bulk_all_or_nothing 口径，payload 带 bulk_reviewer_max/
  bulk_reviewer_all_or_nothing/bulk_is_enforcement=False。
  不新增文件、发布清单仍64件。
- verify 2053/2053 exit=0（2044→2053，新增9项：登录墙/
  changed+unchanged/无效全有全无/具名拒绝/已复核挡整批/
  端点批量取消指派/页表单/审计脱敏标题/落盘重启0600）。
边界：本地样本未部署，批量认领不等于处置/申诉裁决/正式鉴权
已接/上线，enforced/account_actioned恒False，生产六闸仍
0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## ERP工单批量指派负责人（2026-12-29，骨架缺口6）
判定：ERP筛选/排序/分页/工作量已齐，但筛选后派活仍逐件
指派易漏，逐件落盘中途失败还会半批生效。本件只补本地
样本批量指派，不执行、不提醒、不接实时。
- app.py：DraftCollectionsStore.update_records_bulk 全有全无
  （未知/多件/坏变更整批具名拒绝、一次落盘、写失败整批
  回滚）；assign_erp_tickets_bulk 至多50件，空/重复编号/
  超上限/闭集外负责人具名拒绝，任一件未知/已取消整批具名
  erp_bulk_invalid_tickets 带 invalid 清单、applied_total=0
  不半批生效，同人计 unchanged；POST /cockpit/erp/assign-bulk
  管理员专属，ticket_ids 每行一件（亦收重复 id 字段），审计
  erp_ticket_assign_bulk 只记负责人与 changed/unchanged 计数
  不记标题；ERP页加批量表单，payload 带 bulk_assign_max=50/
  bulk_assign_all_or_nothing/bulk_is_execution=False。
  不新增文件、发布清单仍64件。
- verify 2062/2062 exit=0（2053→2062，新增9项：登录墙/
  changed+unchanged/无效全有全无/具名拒绝/已取消挡整批/
  端点批量取消指派/页表单/审计脱敏标题/落盘重启0600）。
- 本地实起 PORT=9265：health200 sellable=0、login200、
  未登录批量端点403。
边界：本地样本未部署，批量指派不等于执行/提醒/实时已接/
上线，executed恒False，生产六闸仍0/6、deploy_allowed恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## ERP工单批量人工确认（2026-12-29，骨架缺口6）
判定：筛选后逐件确认易漏，逐件落盘中途被依赖/子任务闸拦
还会半批生效。本件只补本地样本批量确认登记，不执行、
不提醒、不接实时。
- app.py：confirm_erp_tickets_bulk 至多50件全有全无，任一件
  未知/已取消/依赖未确认/子任务未完成整批具名
  erp_bulk_invalid_tickets 带 invalid 清单、applied_total=0
  不半批生效；已确认计 unchanged；批量不许子任务覆写
  （bulk_override_allowed=False，覆写只走单件具名留痕）；
  同批前置单随批确认下游可确认；空/重复编号/超上限具名
  拒绝；一次落盘写失败整批回滚。POST /cockpit/erp/confirm-bulk
  管理员专属，ticket_ids 每行一件（亦收重复 id 字段），审计
  erp_ticket_confirm_bulk 只记 changed/unchanged 计数不记标题；
  ERP页加批量确认表单，payload 带 bulk_confirm_max=50/
  bulk_confirm_all_or_nothing/bulk_confirm_override_allowed=False。
  不新增文件、发布清单仍64件。
- verify 2071/2071 exit=0（2062→2071，新增9项：登录墙/
  changed+unchanged+同批依赖/子任务闸挡整批/批外依赖挡/
  具名拒绝/已取消挡整批/端点同批依赖/页表单/审计脱敏标题；
  首跑审计 detail 脱敏1红，detail 加 bulk 前缀后复跑全绿）。
- 本地实起 PORT=9267：health200 sellable=0、login200、
  未登录批量确认端点403。
边界：本地样本未部署，批量确认不等于执行/提醒/实时已接/
上线，executed恒False，生产六闸仍0/6、deploy_allowed恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 核实观测历史（2026-12-29，缺口3）
判定：观测账此前只有每类最新槽位状态，撤回要 observation_id
却无处查历史，错观测找不回。本件只补管理员审计清单，
不抓取、不接生产数据源。
- skeleton_topbar.py：VerifiedObservationLedger.history 最新先看，
  kind 四闭集/state fresh/stale/retracted 闭集/q 大小写不敏感
  搜 id/种类/来源名/来源引用/值（超100字具名），limit1-200/
  offset>=0 opt-in 分页，坏值具名 invalid_observation_history_*；
  行带 id/kind/state/值/来源/年龄/TTL/撤回痕，幂等键与摘要
  永不入，空集具名 named_empty_no_observation_history。
- app.py：顶栏 payload 带 observation_history，管理员专属、
  非管理员具名 named_empty_admin_only 不显行；顶栏页加历史表
  与筛选表单，页/API 同口径、坏筛选同回400，审计只记
  query_keys 不记搜索词。不新增文件、发布清单仍64件。
- verify 2080/2080 exit=0（2071→2080，新增9项：最新先三态/
  种类状态关键词筛选/分页/具名拒绝/非管理员具名空/页表单/
  审计无搜索词/API坏值400/页坏值400）。
边界：本地样本未部署，历史清单不等于生产数据源已接/上线，
production_connected恒False，生产六闸仍0/6、deploy_allowed恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。


## 核实观测来源汇总（2026-12-29，缺口3）
判定：观测历史已有逐行清单，但看不出哪家来源总陈旧/总被
撤回。本件只补管理员来源汇总，不抓取、不接生产数据源。
- skeleton_topbar.py：history 带 source_summary，按筛选后
  全部行（source_summary_scope=filtered_rows_all_pages，
  不随分页截断）以 source_name+kind 分组 total/fresh/stale/
  retracted/retracted_percent/latest_age_seconds，撤回多、
  陈旧多排前，计数闭合 filtered_total；空集具名
  named_empty_no_observation_source_summary，来源引用/
  幂等键/摘要永不入汇总。
- app.py：顶栏页加来源汇总表、API 同口径；非管理员
  source_summary=[] 具名 named_empty_admin_only 不显数。
  不新增文件、发布清单仍64件。
- verify 2086/2086 exit=0（2080→2086，新增6项：汇总闭合
  排序/同源新鲜陈旧最新年龄/筛选全页口径与具名空/
  非管理员具名空/页汇总表/API同口径），登记后复跑见下。
- 本地实起 PORT=9271：health200 sellable=0、login200。
边界：本地样本未部署，来源汇总不等于生产数据源已接/上线，
production_connected恒False，生产六闸仍0/6、deploy_allowed恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 核实观测批量撤回（2026-12-29，缺口3）
判定：观测历史/来源汇总已能找出一家坏来源的错观测，但
逐件撤回易漏、逐件落盘中途失败还会半批生效。本件只补
本地账批量撤回，不抓取、不接生产数据源。
- skeleton_topbar.py 29,000B sha256 `1eabf88f…`：
  retract_bulk 至多50件全有全无，空/重复/超上限/无原因
  具名拒绝，任一件未知/已撤回整批具名
  observation_bulk_invalid_ids 带 invalid 清单、
  applied_total=0 不半批生效，一次落盘0600写失败整批
  回滚，墓碑留同一原因，kind_totals 分种类计数；
  history 带 bulk_retract_max/all_or_nothing。
- app.py 933,264B `079f8b1e…`（不新增文件、发布清单仍
  64件）：POST /cockpit/skeleton/observation-retract-bulk
  管理员专属（骨架 POST 登录墙401），observation_ids
  每行一件（亦收重复 observation_id 字段），顶栏页加
  批量表单，审计只记 changed 计数不记原因/观测ID。
- verify.py 710,904B `5ad5635b…` 2095/2095 exit=0
  （2086→2095，新增9项：无效全有全无/具名拒绝/批量
  墓碑与槽位回退/已撤回挡整批/页表单/端点/审计只记
  计数/登录墙/落盘重启0600；首跑 cookie 变量名与
  req body 参数两处对齐后全绿）。
- 本地实起 PORT=9273：health200 sellable=0、login200。
边界：本地样本未部署，批量撤回不等于生产数据源已接/
上线，production_connected恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 对话已完成答案过期可见（2026-12-29，缺口2）
判定：已完成答案未确认7天过期清掉，但主人清单此前不显
到期时间，答案会静默消失。本件只补到期可见，不接引擎、
不编答案。
- skeleton_input.py 63,744B sha256 `a79f82e9…`：list_own
  completed_items 逐件带 answer_expires_at/answer_age_seconds/
  answer_seconds_left/answer_expiring_within_24h，清单带
  completed_expiring_within_24h_total/
  soonest_completed_answer_expires_at，无已完成答案具名
  named_empty_no_completed_answer 不编数，他人不列；
  status 同口径带最早过期与24小时临期计数。
- app.py 933,946B `214065a0…`（不新增文件、发布清单仍
  64件）：底部输入页已完成逐件显答案过期/剩余秒数/
  24小时内过期请确认，标题带临期件数，队列行带已完成
  答案最早过期与临期计数，API 同口径。
- verify.py 713,656B `3e0ba272…` 2100/2100 exit=0
  （2095→2100，新增5项：具名空/到期字段/24小时临期
  主人隔离与状态/页明标/API明标），登记后复跑仍全绿。
- 本地实起 PORT=9275：health200 sellable=0、login200。
边界：本地样本未部署，到期可见不等于引擎已接线/上线，
answer 恒 None（队列状态面）、engine_wired 恒 False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 核实观测槽位新鲜到期可见（2026-12-29，缺口3）

判定：四类观测槽此前只显年龄与 fresh/stale，新鲜槽何时
到期、已陈旧多久看不出，槽位静默变陈旧。本件只补到期
可见，不抓取、不接生产数据源。

- skeleton_topbar.py：status 每槽带 ttl_seconds/expires_at/
  seconds_left/stale_seconds/expiring_within_3600，具名空槽
  字段 None 不编数；slot_health 四槽 fresh/stale/empty
  计数闭合=4、1小时内到期计数、最早新鲜到期、无新鲜槽
  具名 named_empty_no_fresh_observation_slot、
  health_is_production 恒 False。
- app.py（不新增文件、发布清单仍64件）：顶栏 payload 带
  weather_expires_at/seconds_left/expiring_within_3600，
  顶栏页显新鲜到期/剩余秒/槽位健康行，页/API 同口径。

亲跑：verify 2106/2106 exit=0（2100→2106，新增6项：
具名空/新鲜临期/陈旧秒数/计数闭合/页/API）。

边界：本地样本未部署，到期可见不等于生产数据源已接/上线，
production_connected 恒 False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 对话主人待处理配额可见（2026-12-29，缺口2）

判定：每主人待处理上限100件（pending+claimed），但主人
此前看不出已用/剩余，撞上限才被具名拒绝。本件只补配额
可见，不接引擎、不编答案。

- skeleton_input.py 65,871B sha256 `890f4f15…`：list_own 带
  pending_quota_own（used/limit/remaining/percent/state
  ok/near_limit/at_limit，90件起接近上限），只计本人行、
  他人不串；坏主人具名 named_empty_owner_invalid_no_quota
  不编数；status 带匿名分布 owners_with_pending_total/
  max_owner_pending_total/owners_near_limit_total/
  owners_at_limit_total，只计数主人摘要永不入。
- app.py 935,727B `ca1b40f4…`（不新增文件、发布清单仍
  64件）：底部输入页我的待处理标题显本人配额已用/剩余/
  状态（接近/已达上限明标），队列行显主人配额分布只计数
  不显身份，API 同口径。

亲跑：verify.py 718,856B `e7c90ee2…` 2114/2114 exit=0
（2106→2114，新增8项：空配额/接近上限/主人隔离/达上限
拒绝/状态匿名分布/坏主人具名空/页/API）。本地实起
PORT=9279：health200 sellable=0、login200。

边界：本地样本未部署，配额可见不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed
恒False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 隐私同意变更历史（2026-12-29，缺口6）

判定：聚合同意此前只存当前值+更新时刻，授予后撤销即
覆盖，事后无据证明何时授予/撤销。本件只补本地同意
变更账，不接生产同意/导出/删除。

- privacy.py 21,436B sha256 `d1ea114b…`：逐次真变更入账
  grant/revoke（seq单调/changed_at），同值 unchanged
  不入账不刷更新时刻；有界1000件、账满淘汰最旧撤销
  永不被挡、首序号>1明标 truncated；payload 带
  consent_history/grant/revoke计数、空账具名
  named_empty_no_consent_history、is_production恒False；
  落盘0600旧文件无历史字段兼容加载、历史末件与当前值
  不符具名 privacy_corrupt、写失败回滚；本地删除连带
  清历史并计 consent_history_removed。
- app.py 936,162B `953688b2…`（不新增文件、发布清单仍
  64件）：隐私页显同意变更历史行，导出包 consent 段带
  同口径历史，API 同口径。

亲跑：verify.py 722,892B `e04d7090…` 2122/2122 exit=0
（2114→2122，新增8项：具名空同值不入/授予撤销序列/
落盘重启旧档兼容/坏历史具名/本地删除清账计数/导出段/
页/API）。本地实起 PORT=9281：health200 sellable=0、
login200。

边界：本地样本未部署，同意历史不等于生产同意/导出/
删除已接/上线，production_deleted恒False，生产六闸
仍0/6、deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 本人会话到期可见（2026-12-29，骨架缺口6）

判定：本人会话有绝对过期与空闲超时双闸，但清单只显
登录/最近时刻，用户看不出哪处何时被踢、会话静默掉线。
本件只补有效截止可见，不接正式鉴权。

- session_guard.py 17,038B sha256 `25a42381…`：list_own
  逐处带 idle_expires_at/effective_expires_at（双闸取
  早者）/expiry_gate（absolute/idle）/seconds_left/
  expiring_within_3600，只列本人、令牌永不回显。
- app.py 937,239B `78cfff82…`（不新增文件、发布清单仍
  64件）：own_sessions 带 soonest_effective_expires_at/
  expiring_within_3600_total/无会话具名
  named_empty_no_own_session/expiry_is_production_auth
  恒False；设置页逐处显有效截止/闸/剩余秒/1小时临期，
  页/API同口径。

亲跑：verify.py 724,642B `ca861307…` 2127/2127 exit=0
（2122→2127，新增5项：空闲闸有效截止/绝对闸有效截止/
主人隔离具名空/页/API）。本地实起 PORT=9283：
health200 sellable=0、login200。

边界：本地样本未部署，到期可见不等于正式鉴权已接/
上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 两内部群置顶上限+置顶序（2026-12-29，骨架缺口6）

判定：两内部群置顶此前无上限、按消息登记序排，置顶多
了群头被旧置顶埋没，最新结论沉底，且看不出谁置顶的。
本件只补本地样本置顶上限与序，不接实时。

- app.py 939,048B `fd23a62b…`（不新增文件、发布清单仍
  64件）：GROUP_PIN_MAX=20/群，超限具名
  group_pin_limit_reached 带 pinned_count/pinned_limit
  不落盘；达上限重复置顶仍 unchanged 不改置顶人，取消
  置顶释放名额；pinned() 最近置顶先看（pinned_at 降序、
  同秒 seq 降序）；payload 带 pinned_limit/
  pinned_remaining/pinned_at_limit/pin_order=
  pinned_at_desc，群页置顶区显上限/序/达上限提示，
  消息置顶标显置顶人，页/API同口径。

亲跑：verify.py 727,421B `0023ac1d…` 2134/2134 exit=0
（2127→2134，新增7项：超限具名拒绝/达上限重复置顶
unchanged/最近置顶先序/取消释放名额/落盘重启0600/
页/API），登记后复跑仍全绿。本地实起 PORT=9285：
health200 sellable=0、login200。

边界：本地样本未部署，置顶上限不等于实时已接/上线，
realtime恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 安全案件内部备注（2026-12-29，骨架缺口6）

判定：安全队列已有优先级分诊、复核负责人、期限与筛选，
但复核交接无处记，负责人换手只能靠口头。本件只补本地
样本追加式内部备注，不处置、不裁申诉、不接正式鉴权。

- app.py 945,437B `dce5048a…`（不新增文件、发布清单仍
  64件）：SafetyCaseStore.add_note 作者闭集掌舵人/
  DeepRhys/六弟，每案至多50条/条500字，只追加不改不删，
  待复核与已复核可记；空文/超长/闭集外作者/未知/已撤回/
  达上限具名拒绝不落盘，落盘0600写失败回滚、旧文件无
  notes字段兼容加载、坏备注具名corrupt；撤回案件备注
  正文随标题一并清掉只留哈希墓碑。payload带
  notes_summary/notes_cap_per_case/note_max_chars/
  notes_are_enforcement=False，待复核行带notes/notes_total，
  安全页加备注列+汇总行+表单，CSV只加notes_total列不记
  正文。POST /cockpit/safety/cases/note 管理员专属未登录
  401，审计 safety_case_note 只记notes_total不记标题正文。

亲跑：verify.py 731,465B `d34e4e25…` 2145/2145 exit=0
（2134→2145，新增11项：登录墙/追加序作者/具名拒绝/
上限具名/落盘重启0600/端点/页表单正文/API汇总/
CSV只计数无正文/审计脱敏/撤回清正文），登记后复跑
仍全绿。本地实起 PORT=9287：health200 sellable=0、
login200、未登录备注端点401。

边界：本地样本未部署，备注不等于处置/申诉裁决/正式
鉴权已接/上线，enforced/account_actioned恒False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 安全申诉待裁分诊序（2026-12-29，骨架缺口6）

判定：申诉待裁此前按登记序，urgent申诉沉底、逐件等了
多久看不出。本件只补分诊序+年龄派生，不裁申诉、不处置。

- app.py 948,461B `7df07678…`（不新增文件、发布清单仍
  64件）：appeal_cases 按优先级降序、同级申诉最旧先
  （年龄未知垫后），逐件带 appeal_age_seconds/
  appeal_age_state（fresh/stale超7天/age_unknown坏时刻
  具名不编数）；appeal_triage 汇总 total/by_priority/
  urgent_total/stale_total/age_unknown_total/
  oldest_age_seconds，空集具名
  named_empty_no_appeal_pending，triage_is_decision
  恒False。payload 带 appeal_triage/appeal_order，安全页
  申诉表加 priority/年龄列+分诊汇总行，页/API同口径。

亲跑：verify.py 734,345B `eb37b7e6…` 2151/2151 exit=0
（2145→2151，新增6项：urgent先于最旧/陈旧年龄派生/
汇总闭合/API/页分诊序/清理恢复；首跑页序断言撞已复核
表同名行，改申诉区内比序后复跑全绿），登记后复跑
仍全绿。本地实起 PORT=9289：health200 sellable=0、
login200。

边界：本地样本未部署，分诊序不等于申诉裁决/处置/正式
鉴权已接/上线，enforced/account_actioned恒False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 安全申诉负责人指派（2026-12-29，骨架缺口6）

判定：申诉待裁已有分诊序，但无认领人，urgent申诉
无人接只能靠口头。本件只补认领，不裁申诉、不处置。

- app.py 955,051B `0db3c0fe…`（不新增文件、发布清单仍
  64件）：set_appeal_reviewer 负责人闭集掌舵人/DeepRhys/
  六弟，只认 appeal_pending，unassigned 取消指派、同人
  unchanged、未知/已撤回/非待裁/闭集外具名拒绝，落盘
  0600写失败回滚、加载校验成对闭集且只许待裁行带指派；
  撤回申诉连带清指派、重新申诉从无主开始。appeal_triage
  带 by_appeal_reviewer/appeal_unassigned_total/
  urgent_appeal_unassigned_total，计数闭合 total；
  appeal_reviewer_is_decision 恒False。安全页申诉表加
  appeal_reviewer 列+分诊行计数+指派表单，payload 带
  appeal_reviewers，端点 POST /cockpit/safety/cases/
  appeal-reviewer 管理员专属未登录401，审计只记负责人/
  结果不记标题。

亲跑：verify.py 738,994B `5baaef53…` 2163/2163 exit=0
（2151→2163，新增12项：非待裁具名/urgent无主计数/
指派只认领/unchanged与具名拒绝/登录墙/端点改派/页
表单负责人/API分诊/审计无标题/落盘重启0600/撤回清
指派/清理恢复），登记后复跑仍全绿。本地实起
PORT=9291：health200 sellable=0、login200。

边界：本地样本未部署，认领不等于申诉裁决/处置/正式
鉴权已接/上线，enforced/account_actioned恒False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 安全申诉待裁期限（2026-12-29，骨架缺口6）

判定：申诉待裁已有分诊序与负责人，但无裁决期限，urgent
申诉何时到期只能靠口头。本件只补期限登记，不裁申诉、
不处置。

- app.py 961,884B `2bb0331d…`（不新增文件、发布清单仍
  64件）：set_appeal_due_date 只认 appeal_pending，空值/
  none 清除，坏日期/未知/已撤回/非待裁具名拒绝、同值
  unchanged，落盘0600写失败回滚、加载成对校验且只许
  待裁行带期限；撤回申诉连带清期限、重新申诉从无期限
  开始。appeal_cases 逐件带 appeal_due_date/appeal_due_view
  （逾期/今日/临期/已排期/无期限具名不编数），
  appeal_triage 带 appeal_due_summary 五态闭合 total 与
  urgent_appeal_overdue_total/urgent_appeal_no_due_date_total
  单独计数，appeal_due_is_decision 恒 False。安全页申诉表
  加 appeal_due_date 列+分诊行期限汇总+设期限表单，payload
  带 appeal_due_states/appeal_due_summary，端点 POST
  /cockpit/safety/cases/appeal-due-date 管理员专属未登录401，
  审计只记日期/结果不记标题。

亲跑：verify.py 743,863B `ea705969…` 2175/2175 exit=0
（2163→2175，新增12项：非待裁具名/urgent无期限计数/
逾期设期限/unchanged与坏日期具名/登录墙/端点临期/页
表单汇总/API分诊/审计无标题/落盘重启0600/撤回清期限/
清理恢复），登记后复跑仍全绿。本地实起 PORT=9293：
health200 sellable=0、login200、未登录期限端点401。

边界：本地样本未部署，期限不等于申诉裁决/处置/正式
鉴权已接/上线，enforced/account_actioned恒False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 安全申诉待裁 CSV 导出（2026-12-29，骨架缺口6）

判定：申诉分诊序/负责人/期限已齐，但申诉队列无整表导出
（待复核 CSV 只导 pending），管理员只能逐件抄。本件只补
本地样本导出，不裁申诉、不处置账号。

- app.py 964,814B `1c06298f…`（不新增文件、发布清单仍
  64件）：safety_appeal_csv_bytes 照 appeal_cases 分诊序
  导出全部待裁行，列含 priority/review_verdict/
  appeal_ground/appeal_age/appeal_reviewer/appeal_due_date/
  appeal_due_state/notes_total 与 enforced/account_actioned/
  appeal_decision/sample_data/deployed/sellable/charging
  明标，备注只记计数正文永不入，公式注入引号前缀；
  GET /cockpit/safety/appeal-export.csv 管理员专属未登录
  401、附件 safety-appeal-sample.csv、审计
  export_safety_appeal_csv 只记 appeal_total 不记标题；
  安全页申诉表下加导出链接，payload 带 appeal_export_path/
  appeal_export_is_decision=False。

亲跑：verify.py 746,099B `96971313…` 2182/2182 exit=0
（2175→2182，新增7项：登录墙/分诊行明标公式注入前缀/
备注只计数无正文/页链接/API路径非裁决/审计无标题/
撤回后不入导出），登记后复跑仍全绿。本地实起
PORT=9295：health200 sellable=0、login200、未登录申诉
导出401。

边界：本地样本未部署，导出不等于申诉裁决/处置/正式
鉴权已接/上线，enforced/account_actioned/appeal_decision
恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 安全申诉批量指派负责人（2026-12-29，骨架缺口6）

判定：申诉分诊序/单件负责人/期限/导出已齐，但申诉队列
逐件认领易漏、逐件落盘中途失败还会半批生效。本件只补
本地样本批量认领，不裁申诉、不处置账号。

- app.py 971,416B `be07df65…`（不新增文件、发布清单仍
  64件）：SafetyCaseStore.set_appeal_reviewer_bulk 至多
  50件全有全无，空/重复标题/超上限/闭集外负责人具名
  拒绝；任一件未知/已撤回/非待裁整批具名
  safety_appeal_bulk_invalid_cases 带 invalid 清单、
  applied_total=0 不半批生效；同人计 unchanged、写失败
  整批回滚、落盘0600。POST
  /cockpit/safety/cases/appeal-reviewer-bulk 管理员专属，
  titles 每行一件（亦收重复 title 字段），审计
  safety_appeal_reviewer_bulk 只记负责人与
  changed/unchanged 计数不记标题；安全页加批量表单，
  payload 带 appeal_bulk_reviewer_max=50/
  appeal_bulk_reviewer_all_or_nothing/
  appeal_bulk_is_decision=False。

亲跑：verify.py 751,370B `47ae4ce7…` 2193/2193 exit=0
（2182→2193，新增11项：登录墙/changed+unchanged/无效
全有全无/具名拒绝/非待裁挡整批/端点批量取消指派/页
表单/API字段/审计脱敏标题/落盘重启0600/清理恢复），
登记后复跑仍全绿。本地实起 PORT=9297：health200
sellable=0、login200。

边界：本地样本未部署，批量认领不等于申诉裁决/处置/
正式鉴权已接/上线，enforced/account_actioned 恒False，
生产六闸仍0/6、deploy_allowed恒False，sellable=0、
charging=false、purchasable=false、price=null，真数
0/118未翻。

## 两内部群消息 CSV 导出（2026-12-29，骨架缺口6）

判定：群消息已有搜索/分页/置顶/收藏/转发/话题串，但无
整表导出，管理员只能逐条抄。本件只补本地样本导出，
不接实时。

做了什么：app.py 不新增文件、发布清单仍64件。
group_export_rows 照 group 闭集 daily/dev 与 q 搜索同口径
（发送者/正文大小写不敏感、撤回行永不命中、超100字具名
invalid_search_query、坏群具名 unknown_group）；无 q 导
全部行，撤回行只显 state=withdrawn 正文恒空，幂等键
哈希/正文哈希永不入。group_messages_csv_bytes 列闭集含
group/seq/message_id/sender/text/state/时刻/置顶/回复/
转发出处/reactions_total 与 sample/deployed/sellable/
charging/realtime 明标，公式注入引号前缀。GET
/cockpit/groups/export.csv 管理员专属未登录401、坏筛选
具名400、附件 groups-sample.csv、审计
export_group_messages_csv 只记 exported_total 不记正文；
群页导出链接保 q，payload 带 export_path/
export_is_realtime=False。

亲跑：verify.py 2204/2204 exit=0（2193→2204，新增11项：
登录墙/行公式注入明标/搜索筛选/坏群具名/坏查询具名/
撤回正文不入/撤回不命中搜索/页链接保q/API字段/审计
无正文/清理），登记后复跑仍全绿。本地实起 PORT=9299：
health200 sellable=0、login200、未登录导出401。

边界：本地样本未部署，导出不等于实时已接/上线，
realtime 恒False，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## ERP工单批量取消（2026-12-29，骨架缺口6）

判定：筛选后逐件取消易漏，逐件落盘中途失败还会半批生效；
取消前置单还会让已确认下游链断裂。本件只补本地样本批量
取消登记，不执行、不提醒、不接实时。

做了什么：app.py 980,726B sha256 `8500f2ba…`（不新增文件、
发布清单仍64件）：cancel_erp_tickets_bulk 至多50件全有全无，
原因闭集 mistaken/duplicate/no_longer_needed/superseded，
任一件未知/多件/坏状态/有批外已确认下游
（erp_ticket_has_confirmed_downstream）整批具名
erp_bulk_invalid_tickets、applied_total=0 不半批生效；
已取消计 unchanged 不覆写原原因，同批下游随批取消不挡；
空/重复编号/超上限/闭集外原因具名拒绝；一次落盘写失败
整批回滚。POST /cockpit/erp/cancel-bulk 管理员专属未登录401，
ticket_ids 每行一件（亦收重复 id 字段），审计
erp_ticket_cancel_bulk 只记原因与 changed/unchanged 计数
不记标题；ERP页加批量取消表单，payload 带
bulk_cancel_max=50/bulk_cancel_all_or_nothing/
bulk_cancel_reasons，bulk_is_execution 恒 False。

亲跑：verify.py 757,794B `02e2baee…` 2212/2212 exit=0
（2204→2212，新增8项：登录墙/changed+unchanged不覆写/
无效全有全无/具名拒绝/批外已确认下游挡整批/端点同批
下游随批取消/页表单/审计脱敏标题）。本地实起 PORT=9301：
health200 sellable=0、login200、未登录批量取消401。

边界：本地样本未部署，批量取消不等于执行/提醒/实时已接/
上线，executed 恒 False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 核实观测来源隔离（2026-12-29，骨架缺口3）

判定：观测来源汇总已能看出哪家来源总被撤回，但坏来源仍可
继续入账把槽位重新填上错值，撤回只是事后清理。本件只补
本地账来源隔离，不抓取、不接生产数据源。

做了什么：skeleton_topbar.py 38,422B sha256 `b2295335…`：
set_quarantine 按 source_name+kind 隔离/解除（上限100件），
隔离须具名原因、重复隔离/重复解除 unchanged、未知种类/
空来源/坏动作/无原因具名拒绝；record 对隔离来源新入账
具名 observation_source_quarantined 不落账，幂等重发不算
新入账、其它种类不受影响、旧行不删（槽位标
source_quarantined，撤回才移除）；history 带 quarantines
名单/quarantine_total/具名空、来源汇总逐组 quarantined
标记，非管理员具名空不显名单；落盘升 v2（rows+quarantines）
0600 写失败回滚，v1 rows-only 旧档兼容加载、坏隔离行具名
corrupt。app.py 983,400B `b2cd1075…`（不新增文件、发布
清单仍64件）：POST /cockpit/skeleton/
observation-source-quarantine 管理员专属（骨架 POST 登录墙
401），顶栏页加隔离表单+名单表+汇总 quarantined 列，审计
cockpit_skeleton_observation_quarantine 只记 kind:action:结果
不记来源名/原因。

亲跑：verify.py 764,604B `df1b60a0…` 2225/2225 exit=0
（2212→2225，新增13项：具名空/隔离挡新入账/其它种类与
幂等重发/槽位标记汇总标记/幂等与具名拒绝/解除重开/
非管理员具名空/页表单/端点/审计脱敏/端点解除清理/
登录墙/落盘v2+v1兼容0600）。本地实起 PORT=9303：
health200 sellable=0、login200、未登录隔离端点被拦403。

边界：本地样本未部署，隔离不等于生产数据源已接/上线，
production_connected 恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 核实观测来源隔离到期/续期（2026-12-29，骨架缺口3）

判定：来源隔离此前无期限，坏来源修好后仍被永久挡住，
直到有人记得手动解除。本件只补本地账隔离期限，
不抓取、不接生产数据源。

做了什么：skeleton_topbar.py 47,216B sha256 `6579526b…`：
新隔离带 1/7/30 天闭集复核期限（默认7天、闭集外具名
invalid_observation_quarantine_duration），到期自动放行、
过期行留名单具名 expired 不再挡入账/槽位/来源汇总；
显式期限再隔离即续期（保 quarantined_at、记 renewed_at），
无显式期限重复隔离仍 unchanged；旧无期限行具名
legacy_no_expiry 仍挡（fail-closed），显式期限续期可转
有期限；history/status 带 quarantine_expired_total/
legacy_no_expiry_total/1天内到期计数/最早到期/闭集与
默认天数，逐行 state/expires_at/seconds_left；落盘仍 v2
0600、旧档兼容、坏 expires_at/renewed_at 具名 corrupt。
app.py 985,052B `d978cb6a…`（不新增文件、发布清单仍64件）：
隔离表单加期限下拉（默认7天），名单表加 state/expires_at/
seconds_left，端点收 duration_days，非管理员具名空同口径，
审计仍只记 kind:action:结果不记来源名/原因。

亲跑：verify.py 770,056B `0aaba049…` 2235/2235 exit=0
（2225→2235，新增10项：默认7天到期可见/坏期限具名/
显式续期延长/到期放行/旧无期限fail-closed/旧行续期
落盘0600/页表单/端点期限/端点坏期限/端点清理）。
本地实起 PORT=9305：health200 sellable=0、login200。

边界：本地样本未部署，到期/续期不等于生产数据源已接/
上线，production_connected恒False，生产六闸仍0/6、
deploy_allowed恒False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 账号待处理逐行年龄/到期可见（2026-12-29，缺口6）

判定：三队列健康只有总数/临期计数，管理员看不出哪件未验证
注册临期、哪件已验证待放行等最久。本件只补逐行派生，不
放行、不驳回、不取消、不发信。

app.py 988,310B `a527b8e3…`（不新增文件、发布清单仍64件）：
account_pending_row_view 逐行带 age_seconds/expires_at/
seconds_left/expiring_within_24h/waiting_state，未验证照
created_at+TTL、已验证具名 named_no_ttl_prune_for_verified
到期字段 None 不编数、找回照自身 expires_at、坏 created_at
具名 age_unknown；注册/找回/邮箱验证三 payload 管理员行同
口径，公开 payload pending 恒空不枚举；三页加 age/expiry 列。

亲跑：verify.py 773,700B `737b8d0f…` 2246/2246 exit=0
（2235→2246，新增11项：未验证临期/已验证具名无TTL/找回
自身到期/坏时刻具名/三API行与公开空/三页/清理；首跑密码
太弱与找回邮箱口径对齐后全绿）。
本地实起 PORT=9307：health200 sellable=0、login200。

边界：本地样本未部署，逐行可见不等于正式鉴权/邮件投递/
放行已接/上线，生产六闸仍0/6、deploy_allowed恒False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 对话本人待处理编辑（2026-12-29，缺口2）

判定：待处理问题打错字此前只能取消重排，丢排位与幂等身份。
本件只补本人 pending 编辑，不接引擎、不编答案。

做了什么：skeleton_input.py 70,552B sha256 `50c069d8…`：
edit_pending 只认本人 pending，原地换文更新哈希、旧原文不
保留，created_at/排位/intent/target 不变，edit_count 上限
100、同文 unchanged、已领取具名 dialogue_edit_not_pending、
他人 dialogue_not_found 不泄存在、空/超长具名；落盘字段
edited_at/edit_count 0600、旧档兼容、坏字段具名 corrupt；
list_own 逐件 editable/edited_at/edit_count。
app.py 989,637B `28b824ca…`（不新增文件、发布清单仍64件）：
POST /cockpit/skeleton/input-edit 本人专属，底部输入页待处理
逐件编辑表单（已领取显不可编辑），审计只记结果/edit_count
不记原文。

亲跑：verify.py 778,027B `810845ab…` 2256/2256 exit=0
（2246→2256，新增10项：编辑保排位/unchanged与幂等跟新文/
他人不泄/已领取具名/坏文具名/落盘0600旧文消失/页表单/
端点/API/清理；首跑落盘测试时刻与会话过期对齐后全绿）。
本地实起 PORT=9309：health200 sellable=0、login200。

边界：本地样本未部署，编辑不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 对话本人待处理置顶（2026-12-29，缺口2）

判定：急件此前只能排在本人积压之后，无处提前。本件只补
本人 pending 置顶，不接引擎、不编答案。

做了什么：skeleton_input.py 76,188B sha256 `5991ed79…`：
set_boost 每主人至多置顶一件、置顶另一件即移位、重复
置顶/取消 unchanged、已领取具名 dialogue_boost_not_pending、
他人 dialogue_not_found 不泄存在、坏动作具名；置顶只排
本人队列最前，跨主人公平轮转不变（他人首问仍先于置顶
急件领取实测），领取消费置顶、取消/过期/失败清置顶；
list_own 逐件 boosted/boosted_at/boostable 与
boosted_own_total，status 带 boosted_pending_total/
boost_limit_per_owner=1/boost_scope=owner_queue_only；
落盘 boosted_at 0600、旧档兼容、非 pending 带置顶具名
corrupt。app.py 991,093B `2c59d240…`（不新增文件、发布
清单仍64件）：POST /cockpit/skeleton/input-boost 本人
专属，底部输入页逐件置顶/取消表单与已置顶计数，审计
只记动作/结果/boosted 不记原文。

亲跑：verify.py 782,285B `a840669c…` 2265/2265 exit=0
（2256→2265，新增9项：本人置顶最前/unchanged与移位/
公平领取序/已领取与他人具名/落盘0600/页表单/端点/API/
清理）。本地实起 PORT=9311：health200 sellable=0、
login200。

边界：本地样本未部署，置顶不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 对话本人已完成答案导出（2026-12-29，骨架缺口2）

判定：未确认答案7天过期清、确认也清，此前只能逐件抄，
过期/确认后无底。本件只补本人已完成答案导出，不接引擎、
不编答案。

做了什么：app.py 993,773B sha256 `f8c89bb0…`（不新增
文件、发布清单仍64件）：dialogue_completed_csv_bytes 照
list_own 本人已完成行导出 dialogue_id/intent/target/
完成与过期时刻/剩余秒/答案/哈希前缀与 sample/deployed/
sellable/charging/engine_wired 明标，公式注入引号前缀；
GET /cockpit/skeleton/input-completed-export.csv 会话本人
专属未登录401、附件 dialogue-completed-sample.csv、审计
export_dialogue_completed_csv 只记 completed_total 不记
答案；待处理原文/他人答案/终态墓碑永不入。底部输入页
已完成区加导出链接，payload 带 completed_export_path/
completed_export_scope=own_completed_only/
completed_export_is_engine 恒 False。

亲跑：verify.py 785,173B `24998b51…` 2271/2271 exit=0
（2265→2271，新增6项：登录墙/只导本人公式注入前缀待
处理原文不入/页链接/API明标/审计只记计数/确认清答案后
导出为空；首跑撞队列存量待处理先被领取，测试改领取
循环暂持存量件、完成本件后释放存量）。本地实起
PORT=9313：health200 sellable=0、login200、未登录导出401。

边界：本地样本未部署，导出不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 发布清单闭合+外部依赖具名（2026-12-29，骨架缺口6收口）

判定：发布清单此前只查列了的文件存在，新模块没列入清单会静默漏出
发布包；且 app.py import 目录外 admin-member-overview 的
overview.py，64件清单不含它，发布包单独拿走起不来。此前
manifest_complete=True 会掩盖这两件事。本件只补闭合核验与具名，
不打包、不部署、不 vendoring 副本（防双正本漂移）。

做了什么：app.py 996,620B sha256 `9697603e…`（不新增文件、发布
清单仍64件）：release_manifest_closure 本目录 *.py 与清单恰好
相等、无重复、漏列/列了不在盘逐件具名；外部依赖 overview.py
具名 location/bytes/sha256/in_manifest=False，
bundle_standalone_ready 按实算现 False；manifest_complete 改为
闭合且列了的齐才 True；RELEASE_BLOCKERS 加
external_dependency_not_in_manifest:overview.py；发布页显闭合
计数/漏列/外部依赖，页/API 同口径。

亲跑：verify.py 787,145B `a1b36a04…` 2276/2276 exit=0
（2271→2276，新增5项：闭合64=64/外部依赖具名非独立/合成
漏列重复不在盘具名/API闭合与卡点/页明标）。本地实起
PORT=9315：health200 sellable=0、login200。

边界：本地样本未部署，清单闭合不等于发布包可独立部署、更不等于
已部署/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。overview.py 入包或去依赖留部署放行时一并裁，
不先抄副本。

## 外部依赖五件入包（2026-12-29，骨架缺口6收口）

判定：上一件只具名 overview.py 一件外部依赖，亲查其后还链
tiers/membership_switch/switch_wiring/admin_skeleton 四件，
发布包单独拿走起不来。本件把五件原文合并入包，不再等部署
放行才裁——入包是本地包完整性，不是部署。

做了什么：新增 member_overview.py 25,689B sha256 `c40979ba…`
（五件只去 import/sys.path/docstring、tiers 表改名避
admin_skeleton.TIERS 撞名，逻辑逐字保留；VENDORED_SOURCES
记五出处入包时 sha256，vendored_drift() 原文件改版具名
drifted、不在盘具名 source_not_on_disk，不静默双正本）；
app.py 996,758B `aea7187b…` 改 import member_overview、
发布清单 64→65 件、RELEASE_BLOCKERS 摘 external_dependency
卡点；release_manifest_closure 外部依赖改照实扫描本目录
py 的 sys.path 入口（合成带 sys.path 的 a.py 具名检出），
现 external_dependencies=[]、bundle_standalone_ready=True，
payload 带 vendored_drift，发布页/API 同口径。

亲跑：verify.py 787,859B `a1e933a1…` 2278/2278 exit=0
（2276→2278，新增2项：外部依赖清零+漂移五件同版/入包价格
功能+合成 sys.path 具名，33处清单件数断言 64→65 对齐）。
隔离实测：只拷清单65件到 /tmp 临时目录 import app 成功、
总览5用户、standalone=True、五出处不在盘具名。本地实起
PORT=9317：health200 sellable=0、login200。

边界：本地样本未部署，包可独立起不等于已部署/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 发布包 import 闭合（2026-12-29，骨架缺口6收口）

判定：清单闭合只查本目录 py 与65件清单相等、sys.path 入口为空，
standalone=True 仍可能掩盖第三方 import——任一模块 import 清单外
第三方包，包单独拿走照样起不来。本件只补 import 闭合核验，不打包、
不部署、不装第三方包。

做了什么：app.py 1,000,060B sha256 `504593ff…`（不新增文件、
发布清单仍65件）：release_manifest_closure 用 AST 核全部 import
（含字面量 __import__/import_module），只许本目录模块或标准库；
第三方具名 external_imports（module/required_by/in_manifest=False）、
非字面量动态 import 具名 dynamic_import_unresolved、坏语法具名
parse_errors，任一在场 import_closure.closed=False 且
bundle_standalone_ready 按实算 False；现本地模块与标准库闭合、
第三方无，发布页/API 同口径。

亲跑：verify.py 789,844B `984d9d8a…` 2281/2281 exit=0
（2278→2281，新增3项：本地+标准库闭合页/API/合成第三方
requests+flask 具名 standalone=False/非字面量动态+坏语法具名）。
本地实起 PORT=9319：health200 sellable=0、login200。

边界：本地样本未部署，import 闭合不等于已部署/上线，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 发布包环境变量配置面清单（2026-12-29）

判定：发布包 import 已闭合可独立起，但运维不知道要配哪些环境
变量、哪些是密钥，配置面散在各模块。app.py release_env_inventory
AST 扫描运行时模块（verify.py 测试件具名排除）环境读法：字面量、
模块常量、辅助函数参数照调用点追、模块级集合/字典变量名循环
读取；只记名字/分类/出处，值永不入清单。现闭合40个：密钥3
（MEMBER_ADMIN_DEMO_PASSWORD/MEMBER_ADMIN_PASSWORD_PBKDF2/
MEMBER_PROD_READBACK_TOKEN，只记名字值走保险库）、路径16、数值13、
设置8；追不到的动态读法具名 dynamic_env_unresolved 且
closed=False（合成无调用点辅助函数实测具名）。发布页/API 同口径
env_inventory。清单齐不等于已配置/已部署，生产六闸仍0/6，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。verify 2285/2285。

## 持久路径备份范围闭合（2026-12-29，骨架缺口6收口）

判定：环境清单路径变量16个、持久备份源15路，差的
MEMBER_ADMIN_ACCESS_LOG_PATH 无具名排除——访问日志是 JSONL
追加日志（单代轮换 .1）非 JSON 状态，入备会撞 JSON 对象校验，
但此前没人具名，恢复静默丢日志无人知道，新增路径变量也可能
静默漏备。本件只补范围对账，不改备份格式、不部署。

做了什么：persistence_backup.py 15,069B `be374750…` 加
EXCLUDED_PATHS 具名排除（理由+恢复不重建+日志损失具名）与
scope_closure(path_env_names)：每路须入备或具名排除，未交代
具名 unaccounted 且 closed=False，排除与入备冲突具名；
status 带 sources_total/excluded_paths/excluded_total。
app.py 1,009,065B `316b3678…`（不新增文件、发布清单仍65件）
release payload 带 backup_scope_closure（照 env_inventory 路径
16路对账：入备15+具名排除1+未交代0、closed=True），发布页
同口径明标具名排除不等于已备份。

亲跑：verify.py 793,738B `e1aeb846…` 2289/2289 exit=0
（2285→2289，新增4项：真路径闭合16=15+1/合成未交代具名/
API/页）。本地实起 PORT=9325：health200 sellable=0、login200。

边界：本地样本未部署，范围闭合不等于备份四证已过/已部署，
访问日志仍不在备份内（具名排除、恢复不重建），生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 发布包运行时要求闭合（2026-12-29，骨架缺口6收口）

判定：import 闭合只证第三方包无，旧解释器/无时区数据照样起
不来——sys.stdlib_module_names 须 Python>=3.10、zoneinfo 须
>=3.9 且 8 个具名时区靠系统 tzdata 或 tzdata 包（不在 65 件
清单内），此前下限与时区依赖均未具名，standalone=True 会掩盖。

做了什么：app.py 1,016,051B sha256 `bc6bb27e…`（不新增文件、
发布清单仍65件）release_runtime_requirements AST 扫描运行时
模块（verify.py 测试件具名排除）已知版本门特性表，算
min_python=3.10（zoneinfo since 3.9 在 skeleton_topbar.py、
sys.stdlib_module_names since 3.10 在 app.py），当前解释器
3.12.3 meets、8 时区探针全在、tz_missing=[]、
tzdata_in_bundle=False 具名来源 system_tzdata_or_tzdata_package；
旧解释器具名 python_below_min:3.10、缺时区逐件具名，
runtime_satisfied 按实算。发布页/API 同口径
runtime_requirements。首跑发布页三路 AST 全扫撞 verify 5 秒
超时，已修：三路共用 AST 解析缓存+env/运行时文本预筛+清单
闭合签名缓存，发布页首调约3.5秒、再调0.03秒。

亲跑：verify.py 795,920B `455b7cba…` 2294/2294 exit=0
（2289→2294，新增5项：真下限3.10/旧解释器+缺时区具名/
合成3.9下限/API/页）。本地实起 PORT=9327：health200
sellable=0、login200。

边界：本地样本未部署，要求齐不等于已部署/上线，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 发布包出口网络清单闭合（2026-12-29，骨架缺口6收口）

判定：import 闭合只证第三方包无，包里若新添一处对外请求
（抓取/回连/发信）此前无人具名，总线/会员地址不暴露、默认
零请求就成口头。

做了什么：app.py 1,022,982B sha256 `843a7c12…`（不新增文件、
发布清单仍65件）release_egress_inventory AST 扫描运行时模块
（verify.py 测试件具名排除）出口调用/网络 import/硬编码外部
URL/动态 getattr 出口名。现仅两处具名：prod_readback.py
urlopen 三闸默认关零请求、地址只从环境读不硬编码；
release_smoke.py HTTPConnection 只连回环字面量、显式演练才
跑。未交代出口/动态出口/硬编码外部地址逐件具名且
closed=False，default_egress 按实算。发布页/API 同口径
egress_inventory。

亲跑：verify.py 798,230B `cd914f4f…` 2298/2298 exit=0
（2294→2298，新增4项：真清单两处具名/合成 socket+硬编码
URL+动态 getattr 具名/API/页）。本地实起 PORT=9329：
health200 sellable=0、login200。

边界：本地样本未部署，清单齐不等于已部署/上线，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 发布包成员与正本清单双向闭合（2026-12-29，骨架缺口6收口）

判定：发布包 collect 此前收任意顶层 .py/.md，与 65 件发布清单
脱钩——新添未列文件静默入包（未经清单审查），清单文件丢了包
照样自洽 verify 通过，清单闭合核验掩盖不了包本身。

做了什么：release_bundle.py 14,377B sha256 `3314674a…`（不新增
文件、清单仍65件）正本清单 EXPECTED_ARTIFACTS(65 py)+
EXPECTED_DOCS(4 md)=69件，app.py 1,021,657B `47711836…`
RELEASE_ARTIFACTS 改同源引用不双正本。collect 双向闭合：未列
具名 bundle_unlisted_file、清单缺失具名 bundle_expected_missing、
重复具名，秘密文件仍先具名 secret_file_in_allowlist；
verify_bundle 照正本清单核成员集，自洽小包具名
bundle_expected_closure_mismatch（unlisted/missing 逐件）；
bundle_closure/status 带 expected_total=69 与闭合计数，发布页/API
同口径。

亲跑：verify.py 800,808B `ab9eec56…` 2303/2303 exit=0
（2298→2303，新增5项：未列具名不入包/缺失具名不静默少包/
自洽小包照正本拒绝/真闭合69=65+4/发布页；API 断言同步收紧
allowlist=69+闭合）。本地实起 PORT=9331：health200
sellable=0、login200。

边界：本地样本未部署，包闭合不等于已部署/上线，生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 发布包校验有界+manifest硬闸全核（2026-12-29，骨架缺口6收口）

判定：发布包 verify 此前无界读入全部成员（解压炸弹可打爆
内存），且 manifest 硬闸只核 gates_passed/deploy_allowed/
sellable/charging 四项——deployed/online/price/entry_total/
format/true_numbers 被篡改照样过，包可自称已部署已上线可售。

做了什么：release_bundle.py 18,043B sha256 `9777b792…`（不新增
文件、清单仍65件）有界上限包16MiB/成员256件/单成员4MiB/
解压总量16MiB，超限具名 bundle_too_large/
bundle_too_many_members/bundle_member_too_large/
bundle_total_too_large，读入带上限+1防头声明撒谎、成员大小
不符具名；manifest 硬闸全核 format/entry_total/六闸/
deployed/online/bundle_is_deployment/sellable/charging/
purchasable/price/true_numbers 逐项照实（真整数防 bool 冒充），
篡改具名 bundle_gate_claim_invalid；条目恰三键、字节真整数、
sha256 六十四位小写十六进制、按名排序、bundle_id 格式核，
变形具名 bundle_manifest_entry_invalid/entries_not_sorted。
status/verify 带 verify_limits，app.py 1,022,283B `c76d181d…`
发布页/API 同口径。

亲跑：verify.py 803,902B `69023c26…` 2308/2308 exit=0
（2303→2308，新增5项：上限具名/超限具名不无界读/硬闸篡改
具名/条目未排序具名/条目变形具名；API/页断言同步收紧）。
本地实起 PORT=9333：health200 sellable=0、login200。

边界：本地样本未部署，有界校验不等于已部署/上线，生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

发布包秘密内容扫描（2026-12-29补，骨架缺口6收口）：此前只拦
.env/credentials 等秘密文件名，硬编码进 .py/.md 的真值照样入包
外发。release_bundle.py 21,386B `f458f9a5…` 八类模式
private_key/aws_access_key/github_token/api_key_sk/slack_token/
google_api_key/jwt/hardcoded_credential_assignment，collect
入包前与 verify_bundle 验包（含 manifest 原文）双扫，命中具名
bundle_secret_content:<文件>:<种类> 只记文件+种类、值永不回显；
status/verify 带 secret_scan（scanned_total=69、findings=[]、
clean=True、values_included=False、
scan_is_no_secret_guarantee=False），app.py 1,024,972B
`95745af4…` 发布页/API 同口径。首扫抓到 verify.py 三处 BYO
假钥匙字面量，已改运行时拼接、包内不再有钥匙形态字面量，运行时
值不变。扫描字面量预筛、四路清单共用 AST 节点表、import 闭合
语句树遍历（动态标记才全 walk），发布页首调不被全量扫描拖超时，起服后台预热清单缓存。verify.py 806,695B `9c64ed8f…` 2312/2312 exit=0
（2308→2312 新增4项：collect 具名不回显/硬编码赋值具名/verify
私钥具名不回显/干净汇总；API/页断言同步收紧），本地实起
PORT=9335 health200 sellable=0、login200。

边界：本地样本未部署，扫描干净不等于无秘密保证、更不等于已部署/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

对话答案待确认徽标（2026-12-29补，骨架缺口2）：已完成答案此前
只在底部输入页可见，用户在别面看不见答案好了，未确认7天过期
清答案会静默丢。app.py 1,030,021B `ec5f0288…`（不新增文件、
发布清单仍65件）dialogue_answer_badge 只计会话本人
completed_awaiting_ack + 24小时内过期 + 本人待处理，答案正文
永不入徽标、他人答案不计、无会话具名
named_empty_no_session、坏主人具名
named_empty_invalid_owner 不显数；左栏浏览大类徽标接本人真数
（badge_state=local_sample_dialogue_answer_ready）、左栏页显
计数行，驾驶舱首页/API 同口径显待确认件数+去底部输入确认
链接，确认后徽标清。verify.py 810,698B `1e1934f0…`
2319/2319 exit=0（2312→2319，新增7项：无会话/坏主人具名空/
只计本人不泄答案/左栏API/左栏页/驾驶舱API/驾驶舱页信号/
确认清徽标；左栏闭合断言同步收紧浏览徽标同口径），本地实起
PORT=9337 health200 sellable=0、login200。

边界：本地样本未部署，徽标不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍 0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

本人会员期限可见（2026-12-29补，骨架缺口6）：会员期限/违规此前
只在管理员列表与详情可见，用户在驾驶舱会员页只看目录与预览，
看不出自己开没开、何时到期、剩几天、会不会自动续费，到期
静默降档。app.py 1,032,591B `ffebb256…`（不新增文件、发布
清单仍65件）own_membership_term_view 只认会话本人行，请求
自报 user_id/email 具名忽略不冒充，无会话具名
named_empty_no_session、未知具名 named_empty_unknown_user
不回退管理员样本不编数；已知带 tier/opened/opened_at/
expires_at/state/days_remaining/violations，邮箱/user_id
永不入，auto_renew 恒 False，expired/expiring_soon 标
renewal_needed，renewal_available 恒 False 卡点
charging_not_open_first_charge_reserved 不编续费成功，
production_term_connected 恒 False；会员页/API own_term
同口径。verify.py 813,660B `ed811046…` 2327/2327 exit=0
（2319→2327，新增8项：无会话具名空/未知不回退/已开无到期
具名/免费未开/临期需续费不可用/请求身份忽略/API/页），
登记后复跑仍全绿，本地实起 PORT=9339 health200 sellable=0、
login200。

边界：本地样本未部署，期限可见不等于生产期限/续费/收费已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

本人存储配额状态可见（2026-12-29补，骨架缺口6）：个人中心此前
只显已用/配额原始字节，用户看不出用了百分之几、还剩多少、
是否临满，上传撞配额才被拒。app.py 1,035,101B `130a737c…`
（不新增文件、发布清单仍65件）own_storage_view 只认会话本人行，
无会话具名 named_empty_no_session、未知具名
named_empty_unknown_user 不回退管理员样本不编数；百分比/剩余/
状态照 storage_utilization 同口径（80% near_quota、100%
at_quota、超 over_quota、无限 unlimited/坏值具名），邮箱/
user_id 永不入，near/at/over 标 upgrade_needed，
upgrade_available 恒 False 卡点
charging_not_open_first_charge_reserved 不编升级成功，
production_storage_connected 恒 False；设置页/API
own_storage 同口径。verify.py 816,631B `acf8cdd9…`
2335/2335 exit=0（2327→2335，新增8项：无会话具名空/未知
不回退/管理员无限具名/入门百分比剩余/临满需升级不可用/超限
剩余钳0/API/页），本地实起 PORT=9341 health200 sellable=0、
login200。

边界：本地样本未部署，配额可见不等于生产存储/升级/收费已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 本人数据源/设备/群配额用量可见（2026-12-29，骨架缺口6）

判定：个人中心此前只显存储配额，数据源/设备/群三项配额
已用/剩余/临满/未含看不见，加设备/建群/接数据源撞限才被拒。
本件只补本人三项配额可见，不接生产配额/升级/收费。

- app.py 1,039,280B `c4b4e66c…`（不新增文件、发布清单仍65件）：
  own_quota_view 只认会话本人行，请求自报身份不入；无会话
  named_empty_no_session/未知 named_empty_unknown_user 具名空
  不回退管理员样本、不编数；sources/devices/groups 逐项
  used/quota/remaining/percent/state，状态照存储同口径
  （80% near_quota/100% at_quota/超 over_quota/配额0
  not_included/无限 unlimited/坏值 invalid_usage·invalid_quota
  具名），汇总 near/at/over/not_included/unlimited 计数，
  邮箱/user_id 永不入；near/at/over 标 upgrade_needed，
  upgrade_available 恒 False 卡点
  charging_not_open_first_charge_reserved 不编升级成功，
  production_quota_connected 恒 False；设置页/API
  own_quota 同口径，未知用户 payload 同带具名空。
  verify.py 820,364B `7d2879a6…` 2343/2343 exit=0
  （2335→2343，新增8项：无会话具名空/未知不回退/管理员无限
  具名/入门三项剩余未含具名/临满达限超限需升级不可用/坏值
  具名/API/页），本地实起 PORT=9343 health200 sellable=0、
  login200。

边界：本地样本未部署，配额可见不等于生产配额/升级/收费已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 本人数据类型选择可见（2026-12-29，骨架缺口3/6）

判定：数据类型页此前只有管理员汇总，本人看不见自己已选几类、
等级配额剩多少、降档是否超配额，链尾 user_choice 在自家面
上不可见。本件只补本人选择可见，不接生产供给/升级/收费。

- app.py 1,042,688B `7e3312d3…`（不新增文件、发布清单仍65件）：
  own_data_selection_view 只认会话本人行，请求自报身份不入；
  无会话 named_empty_no_session/未知 named_empty_unknown_user
  具名空不回退管理员样本、不编数；已存胜样本、降档超配额
  saved_selection_over_quota_named 具名不截断照
  user_selection_view 同口径，带 tier/depth/headline_rows/
  quota/selected/selected_labels/selected_total/remaining/
  over_by/state（ok/at_quota/over_quota/not_included）、
  selectable_total=10/gap_total=9，邮箱/user_id 永不入；
  upgrade_needed 达限/超限/未含起、upgrade_available 恒 False
  卡点 charging_not_open_first_charge_reserved 不编升级成功，
  supply_ready/production_supply_connected 恒 False；数据类型
  页/API own_selection 同口径。verify.py 824,075B `151c3be1…`
  2351/2351 exit=0（2343→2351，新增8项：无会话具名空/未知
  不回退/免费未含具名/入门达限剩余0/已存胜样本/降档超配额
  具名不截断/API/页；首跑前序测试已存选择污染样本，测试先
  清回样本基线后全绿），本地实起 PORT=9345 health200
  sellable=0、login200。

边界：本地样本未部署，选择可见不等于生产供给/升级/收费已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 本人权益开关可见（2026-12-29，骨架缺口6）

判定：权益此前只在管理员详情可见，用户在会员页只看目录，
看不出自己档位到底开哪些；且样本行 features 不含基础四项
（免费用户显空、误以为没有权益），中级以上行里又列着
matrix_social，与 OFF_RESERVED 口径冲突、照抄会冒充已开通。
本件只补本人权益可见，不接生产会员判定/升级/收费。

- app.py 1,046,600B `17b3a3b0…`（不新增文件、发布清单仍65件）：
  own_entitlements_view 只认会话本人行，请求自报身份不入；
  无会话 named_empty_no_session/未知 named_empty_unknown_user
  具名空不回退管理员样本、不编数；10项权益四态分开
  basic_free 4/granted_in_sample_row/not_granted/
  off_reserved_incl_admin 2（matrix_social 与 call 预留恒关
  含管理员，行内列名 listed_in_row 照实标但不冒充开通），
  四态计数闭合 features_total=10，邮箱/user_id 永不入；
  upgrade_needed 未授起、upgrade_available 恒 False 卡点
  charging_not_open_first_charge_reserved 不编升级成功，
  judge_in_membership/bus_only_verifies 明标判定在会员、
  总线只核验，production_membership_connected 恒 False；
  会员页/API own_entitlements 同口径。verify.py 827,325B
  `bde53f10…` 2359/2359 exit=0（2351→2359，新增8项：无会话
  具名空/未知不回退/免费基础免费不显空闭合/入门已授四项/
  matrix 行内列名但预留恒关/管理员预留仍关/API/页），
  本地实起 PORT=9347 health200 sellable=0、login200。

边界：本地样本未部署，权益可见不等于生产会员判定/升级/收费
已接/上线，生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 本人账号状态阶梯可见（2026-12-29，骨架缺口6）

判定：个人中心此前只显 status 原始值，用户看不出自己在
五级阶梯哪一级、下一级是什么、违规数与状态对不对得上、
能不能申诉。本件只补本人状态阶梯可见，不处置、不裁申诉、
不接生产账号状态。

- app.py 1,051,509B `428b6c93…`（不新增文件、发布清单仍65件）：
  own_account_standing_view 只认会话本人行，请求自报身份
  不入；无会话 named_empty_no_session/未知
  named_empty_unknown_user 具名空不回退管理员样本、不编数；
  阶梯照 member_overview LADDER 正本 clean/warned/restricted/
  suspended/banned 五级（violations 驱动 rung，不另建第二套），
  带 status_label/rung_position/violations_state/
  expected_status_from_violations/
  status_violations_consistent（不一致具名标出不静默改写）/
  next_status/violations_to_next，坏状态/坏违规具名不编数，
  邮箱/user_id 永不入；appeal_needed 非 clean 起、
  appeal_live 恒 False 卡点 appeal_designed_not_live、
  human_review_by_design、auto_ban_without_appeal 恒 False、
  enforcement_live/standing_is_enforcement 恒 False、
  production_standing_connected 恒 False，设置页/API
  own_standing 同口径。verify.py 832,114B `f1830b59…`
  2368/2368 exit=0（2359→2368，新增9项：无会话具名空/
  未知不回退/免费 clean 第一级/restricted 第三级申诉需
  未上线/状态违规不一致具名/坏值具名/banned 顶级无下一级/
  API/页），本地实起 PORT=9349 health200 sellable=0、login200。

边界：本地样本未部署，状态阶梯可见不等于处置/申诉裁决/正式
鉴权已接/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 对话已完成答案反馈（2026-12-29，骨架缺口2）

判定：已完成答案确认即清答案，质量信号一并全丢，坏答案
无痕、引擎无从学。本件只补本人反馈登记，不接引擎、不编答案。

- skeleton_input.py 84,273B `288418d6…`：rate_completed 只认
  本人 completed，评级闭集 helpful/not_helpful，闭集外具名
  dialogue_answer_rating_invalid，他人 dialogue_not_found
  不泄存在，非 completed 具名 dialogue_answer_not_rateable，
  同评 unchanged、改评带 previous_rating；落盘0600（空评级
  字段不落盘保旧档形状，坏评级/成对时刻具名 corrupt），
  确认/过期/驳回墓碑只留评级不留答案正文，ack 回带
  answer_rating_retained；list_own completed_items 带
  answer_rating/rateable，status 带 helpful/not_helpful/
  rated/unrated 计数与具名空，answer_rating_is_engine 恒 False。
- app.py 1,053,025B `66430614…`（不新增文件、发布清单仍65件）：
  POST /cockpit/skeleton/input-rate 本人专属，底部输入页
  已完成逐件有用/没用表单+当前反馈，审计只记评级/结果
  不记答案，页/API 同口径。verify.py 837,935B `96b5c458…`
  2379/2379 exit=0（2368→2379，新增11项：他人不泄/坏评级
  具名/登录墙/端点/unchanged/改评/页表单/API/审计无答案/
  确认墓碑留评级/落盘0600确认重载/清理），登记后复跑见下。
  本地实起 PORT=9351 health200 sellable=0、login200。

边界：本地样本未部署，反馈不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 对话已完成答案追问链（2026-12-29，骨架缺口2）

判定：已完成答案只能确认清掉或等7天过期，追问只能新开
无链问题、上下文全丢。本件只补本人追问登记，不接引擎、
不编答案。

- skeleton_input.py 94,993B `d94fe551…`：follow_up_completed
  只认本人 completed，他人 dialogue_not_found 不泄存在、
  非 completed 具名 dialogue_followup_not_completed；子件
  新 pending 继承 intent/target/role/tier，只链
  parent_dialogue_id 不复制父答案正文，父件保 completed
  直到确认/过期；followup_depth 深度上限20超限具名
  dialogue_followup_depth_limit，本人/全局配额同 enqueue，
  幂等键按主人隔离同键同文 duplicate、同键异文/异父具名
  idempotency_key_conflict；落盘0600（根行不落链字段保旧档
  形状，坏父ID/深度成对具名 corrupt），list_own 待处理带
  parent/depth、已完成带 followupable/followup_total，
  claim 带 parent/depth，status 带 followup 计数具名空、
  followup_is_engine 恒 False。
- app.py 1,054,710B `f5ab9072…`（不新增文件、发布清单仍65件）：
  POST /cockpit/skeleton/input-followup 本人专属，底部输入页
  已完成逐件追问表单+追问件数、待处理显追问深度，审计只记
  结果/深度/duplicate 不记正文，页/API 同口径
  followup_path/followup_is_engine=False。verify.py 845,270B
  `1d35905d…` 新增11项（他人不泄+非已完成具名/登录墙/端点
  链深度1/幂等 duplicate+冲突/父保 completed 清单链/页表单/
  API/审计无正文/落盘0600重载/深度上限具名/清理），
  2379→2390，登记后复跑见报告。本地实起 PORT=9353
  health200 sellable=0、login200、未登录追问403。

边界：本地样本未部署，追问链不等于引擎已接线/上线，
engine_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 两内部群本人草稿到期（2026-12-29，骨架缺口6）

判定：本人未发送草稿此前无期限，旧草稿永久复活、看不出
何时过期。本件只补本地样本草稿 TTL，不接实时。

- app.py 1,057,150B `6d3069f9…`（不新增文件、发布清单仍65件）：
  GROUP_DRAFT_TTL_SECONDS=7天，draft_own 带
  age_seconds/expires_at/seconds_left/ttl_seconds/
  expiring_within_24h，空草稿具名
  named_empty_no_group_draft 到期字段 None 不编数；到期
  具名 expired_group_draft_pruned 清正文落盘0600、正文
  永不回显，剪枝写失败具名
  expired_group_draft_prune_write_failed 仍藏正文；同文
  未过期 unchanged 不续期、同文已过期为新保存刷新期限。
  群页草稿状态显 expires_at/seconds_left/
  expiring_within_24h/ttl_seconds，payload/API 带
  draft_ttl_seconds/draft_expiry_is_realtime=False 同口径。
  verify.py 849,082B `f194c9ed…` 2398/2398 exit=0
  （2390→2398，新增8项：到期字段临期/同文不续期/到期
  剪枝藏正文落盘0600/同文过期新保存/剪枝写失败藏正文/
  页/API/清理），登记后复跑见报告。本地实起 PORT=9355
  health200 sellable=0、login200。

边界：本地样本未部署，草稿到期不等于实时已接/上线，
realtime 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 两内部群消息编辑窗口（骨架验收具名缺口6）

判定：本人消息此前无时限可改，旧结论被静默改写、回复/反应
指向的正文已变。本件只补本地样本编辑窗口，不接实时。

- app.py 1,059,996B `26772821…`（不新增文件、发布清单仍65件）：
  GROUP_EDIT_WINDOW_SECONDS=900（15分钟，照 created_at）；
  窗口内编辑带 edit_deadline_at/edit_seconds_left，过期具名
  group_message_edit_window_expired 带 message_age_seconds
  不改写，created_at 缺失/未来具名
  group_message_edit_window_unknown fail-closed；同文
  unchanged 不算改写不被窗口挡。群页本人消息窗口内显编辑
  表单+剩余秒、过期显「编辑窗口已过15分钟，不可改写」只留
  撤回；payload/API 带 edit_window_seconds/
  edit_window_is_realtime=False 同口径。
- verify.py 852,365B `2f09ddb3…` 2405/2405 exit=0
  （2398→2405，新增7项：窗口边缘可编/过期具名不改写/
  同文不挡/窗口未知具名/页/API/清理；首跑页断言撞
  最新50条内无过期自有消息，注入旧自有行验过期标、
  验后移除不落盘），登记后复跑见报告。本地实起
  PORT=9357 health200 sellable=0、login200。

边界：本地样本未部署，编辑窗口不等于实时已接/上线，
realtime 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 空闲自动锁屏（2026-12-29，骨架缺口6）

判定：锁屏此前只能手动，离开座位驾驶舱一直敞着；会话空闲
注销30分钟又太粗。本件只补 opt-in 自动锁屏，不注销会话、
不接正式鉴权。

- app.py 1,063,912B `cd78b67b…`（不新增文件、清单仍65件）：
  AUTO_LOCK_CHOICES=(0,300,900,1800) 默认0关，闭集外具名
  auto_lock_seconds_invalid；apply_auto_lock 已锁保原原因、
  未启用具名 named_auto_lock_disabled、无活动基线具名
  named_no_activity_baseline_set 先立基线不立刻锁、空闲到期
  idle_auto_locked lock_reason=idle_auto_lock，活动刷新基线；
  /cockpit 进入先判自动锁；手动锁 manual_lock、解锁清原因
  重置基线；auto_lock_is_logout 恒 False。外观页下拉+状态行、
  锁屏页显 lock_reason、payload/API/驾驶舱聚合面同口径。
- state_store.py 12,194B `c1689b3a…`：auto_lock_seconds 入
  外观白名单闭集校验（管理员+按主人两路），活动基线/锁原因/
  locked 会话级不落盘。
- verify.py 855,071B `9373fe90…` **2414/2414 exit=0**
  （2405→2414，新增9项：默认关具名/闭集外具名/活动刷新/
  到期锁不注销他人不串/解锁重置/无基线具名/页/API/清理；
  首跑状态店白名单未收新键具名报错，补闭集后全绿），
  登记后复跑见报告。本地实起 PORT=9359 health200
  sellable=0、login200。

边界：本地样本未部署，自动锁屏不等于正式鉴权已接/上线，
生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP工单关注者（骨架缺口6）

判定：工单此前只有负责人一人，相关人（掌舵人亲看/另一兄弟
跟进）无处登记，只能靠口头盯。本件只补本地样本关注者名单，
不提醒、不执行、不接实时。

- app.py 1,071,235B `d2519f83…`（不新增文件、清单仍65件）：关注者闭集同三人、
  每单至多2人，负责人本人具名 erp_assignee_already_responsible
  不重复登记；闭集外/重复/超上限/已取消具名拒绝不落盘，
  同集 unchanged，中文逗号可分隔；erp_watchers_view 坏值
  具名计数、负责人混入 assignee_in_watchers 照实标、
  无关注者具名空、watchers_are_reminder 恒 False。
  指派/批量指派新负责人自动移出关注者（watcher_removed_on_assign
  照实标），克隆带关注者剔负责人；筛选 watcher=三人/unwatched
  坏值具名、watcher_counts/unwatched_total、关键词含关注者、
  历史 watchers_set 事件、CSV watchers 列、ERP页关注者列+
  筛选+汇总行+逐件表单，端点 POST /cockpit/erp/watchers
  管理员专属、审计只记件数。
- verify.py 859,506B `98bb9698…` **2425/2425 exit=0**
  （2414→2425，新增11项：登录墙/闭集序 unchanged/具名拒绝/
  筛选计数历史/端点中文逗号审计/页表单链接/CSV列/克隆带/
  已取消具名/指派移出/清关注者；search_fields 断言同步收紧），
  登记后复跑见报告。本地实起 PORT=9361 health200
  sellable=0、login200。

边界：本地样本未部署，关注者不等于提醒/执行/实时已接/上线，
reminder_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 2026-12-29 ERP工单暂缓到期（骨架缺口6）

判定：工单等外部/等掌舵人时此前只能靠口头说先放着，逾期
计数照常催、确认也照常可点，到期该唤醒又无人具名。本件
只补本地样本暂缓登记，不提醒、不执行、不接实时。

- app.py 1,081,466B `6a23f33c…`（不新增文件、清单仍65件）：
  唤醒日+原因闭集 waiting_external/waiting_helmsman/
  blocked_upstream/low_priority_pause，唤醒日须未来1..90天
  （非未来/超90天/坏日期/闭集外原因/已取消具名拒绝不落盘），
  同日同因 unchanged、空/none 清暂缓；erp_snooze_view
  无暂缓具名空、坏值具名、已取消不计、到期
  snooze_expired 待唤醒不自动改状态。暂缓中单件/批量确认
  具名 erp_ticket_snoozed 拦截（批量全有全无不半批生效），
  到期不挡；克隆清暂缓。筛选 snooze=snoozed/
  snooze_expired/none 坏值具名、snooze_counts/汇总
  snoozed+snooze_expired、历史 snoozed_set、CSV
  snoozed_until/snooze_state/snooze_reason 列、ERP页暂缓列+
  筛选+汇总行+逐件表单，端点 POST /cockpit/erp/snooze
  管理员专属、审计只记编号/结果/状态不记标题。
- verify.py 864,519B `7efa7646…` **2437/2437 exit=0**
  （2425→2437，新增12项：登录墙/设置视图/具名拒绝/确认与
  批量拦截/筛选计数历史/到期派生/端点审计/页表单链接/
  CSV列/克隆清/已取消具名/清暂缓可确认），登记后复跑见报告。
  本地实起 PORT=9363 health200 sellable=0、login200、
  未登录暂缓端点403（无 Origin 守卫；verify 内带 Origin
  登录墙401）。

边界：本地样本未部署，暂缓不等于提醒/执行/实时已接/上线，
reminder_wired 恒 False，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 线图自添加源按主人隔离（2026-12-29，骨架缺口6）

判定：自添加源此前全局一份（USER_CHART_SOURCES 全量回显），
任一用户登记的源名/URL 对所有人可见，与用户钥匙用户层、
只查看不托管口径冲突；且无本人删除、URL 可带 api_key 落盘。

- app.py 1,086,755B `2f83e412…`（不新增文件、清单仍65件）：
  登记带 owner_hash（原始 user_id 不落盘、哈希永不回显），
  own_chart_sources 只列本人、旧无主行只管理员可见具名
  legacy_unowned_admin_only；同名按主人判重、每主人上限20件
  具名 chart_source_cap_reached；URL 禁 userinfo/敏感查询
  参数/片段具名 source_url_must_not_carry_credentials，
  名超60字具名；delete_own_chart_source 本人删除、他人/未知
  同具名 chart_source_not_found 不泄存在、写失败回滚；
  charts payload/page 只显本人源+删除表单，端点
  POST /cockpit/charts/sources/delete 管理员专属审计只记名
  与结果；隐私导出 account 带 chart_sources_own、隐私本地
  删除连带清本人源计 chart_sources_removed 他人保留。
- verify.py 867,367B `250bb8b2…` **2446/2446 exit=0**
  （2437→2446，新增9项：主人隔离同名并存/按主人判重/
  URL带凭证具名/删他人不泄/端点作用域/页删除表单不显他人/
  登录墙/删除端点审计/隐私连带清），登记后复跑见报告。
  首跑 urllib 未导入具名报错，改 from-import 后全绿。

边界：本地样本未部署，隔离不等于用户源已接通/上线，
connected 恒 False、view_only、钥匙校验即丢弃不存，
生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 万物接口端点撤销/降权（2026-12-29，骨架缺口6）

判定：端点登记了 act_irreversible 此前无撤销、无降权，
设备丢了/范围给宽了只能干等，命令预览仍照旧放行。

- app.py 1,093,773B `0753ca61…`（不新增文件、清单仍65件）：
  revoke_thing 原因闭集 no_longer_used/scope_too_wide/
  device_lost/suspected_compromise，闭集外具名
  unknown_thing_revoke_reason、未知 thing_not_found、已撤销
  unchanged 墓碑保留；set_thing_scope 只降不升，同级
  unchanged、升权具名 thing_scope_upgrade_forbidden、已撤销
  具名 thing_revoked、坏范围具名不崩；预览对已撤销具名
  thing_revoked 拒绝不执行；同名重新登记复活待核验计
  reactivations 不新增同名行；落盘走草稿店 update_record
  0600 写失败回滚。things payload 带 endpoints_total/
  pending_verify_total/revoked_total/active_scope_counts/
  irreversible_active_total/revoke_reasons/scope_change_rule，
  万物页逐件降权/撤销表单+计数行，端点
  POST /cockpit/things/revoke 与 /cockpit/things/scope
  管理员专属、审计只记名与结果。
- verify.py 871,363B `e0e49700…` **2458/2458 exit=0**
  （2446→2458，新增12项：登记不可逆/只降不升/升权具名/
  坏原因具名/撤销墓碑预览挡/重登复活/登录墙/降权端点审计/
  撤销端点审计/页表单计数/API计数/清理），基线先亲跑
  2446/2446。实起 PORT=9367 health200 sellable=0、login200。

边界：本地样本未部署，撤销/降权不等于端点已接通/已断开
生产连接，connected 恒 False、executed 恒 False，
生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 开发者市场双审登记（2026-12-29，骨架缺口6）

判定：市场草稿此前只有单一 pending_review，图纸「能力+
合规过审」两道闸无处分开登记，一道过一道没过看不出、
不过原因无痕。本件只补本地样本双审登记，不开市场。

- app.py 1,101,260B `0988ac51…`（不新增文件、清单仍65件）：
  MARKET_REVIEW_GATES capability/compliance 分开判，
  verdict pending/pass/fail；不过须照闸具名原因（能力：
  insufficient_capability/interface_unstable/no_support；
  合规：licence_missing/privacy_noncompliant/
  prohibited_content），跨闸原因/未知草稿/未知闸/未知判/
  pass 带原因具名拒绝；同判 unchanged 不重复计数，改判
  带 previous_verdict、review_count 照实增；state 照两闸
  派生 pending_review/review_rejected/
  review_passed_market_closed，旧行缺字段照 pending、
  坏值 review_invalid_named 不编通过；视图恒 published/
  purchasable=False、price=None，篡改行不能自称上架。
  payload 带 review_gates/verdicts/fail_reasons/三态计数、
  review_is_publication=False，市场页逐件双审表单+计数行，
  端点 POST /cockpit/market/review 管理员专属、审计只记
  名/闸/判/结果不记 URL。落盘走草稿店 update_record 0600。
- verify.py 875,531B `ec16acb4…` **2470/2470 exit=0**
  （2458→2470，新增12项：双 pending/具名拒绝/不过须照闸
  原因/单闸过仍待审 unchanged/不过已拒具名/双过市场未开/
  旧行坏值具名/登录墙/端点审计/页表单计数/API计数/清理），
  基线先亲跑 2458/2458。实起 PORT=9369 health200
  sellable=0、login200、未登录双审端点被拦403（无 Origin
  守卫；verify 内带 Origin 登录墙401）。

边界：本地样本未部署，双过不等于上架/开通/可售，
open 恒 False、published/purchasable 恒 False、price 恒
None，买卖提现仍关死，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
真数0/118未翻。

## 媒体自添加源按主人隔离（2026-12-29，骨架缺口6）

判定：媒体源此前全局一份全量回显，任一用户登记的源名/URL
对所有人可见，与「用户钥匙用户层」口径冲突；且无本人删除、
URL 可带 api_key 落盘。本件只补本地样本隔离，不接通用户源、
不抓取。

做了什么：登记带 owner_hash（原始 user_id 不落盘、哈希永不
回显），own_media_sources 只列本人，旧无主行只管理员可见
具名 legacy_unowned_admin_only；同名按主人判重、每主人上限
20件具名 media_source_cap_reached；URL 禁 userinfo/敏感
查询参数/片段具名 source_url_must_not_carry_credentials，
名超60字具名；delete_own_media_source 本人删除、他人/未知
同具名 media_source_not_found 不泄存在、写失败回滚；媒体
页/API 只显本人源+逐件删除表单，端点
POST /cockpit/media/sources/delete 管理员专属、审计只记名
与结果；隐私导出 account 带 media_sources_own、隐私本地
删除连带清本人源计 media_sources_removed、他人保留。

亲跑实数：基线 2470/2470；verify.py 878,440B dfc4125c…
2479/2479 exit=0（新增9项：主人隔离同名并存/按主人判重/
URL带凭证具名/删他人不泄/端点作用域/页删除表单不显他人/
登录墙/删除端点审计/隐私连带清）。app.py 1,106,402B
47338bc6…，不新增文件、发布清单仍65件。

边界：本地样本未部署，隔离不等于用户源已接通/上线，
connected 恒 False、key_stored/key_in_bus 恒 False，生产
六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 开发者市场被拒草稿整改重提（2026-12-29，骨架缺口6）

判定：双审被拒后同名被 duplicate 检查永久占位，厂商整改了
也只能撤回重登、双审历史全丢。本件只补本地样本整改重提，
不开市场、不上架。

做了什么：`resubmit_market_listing` 只认 `review_rejected`
（未被拒具名 `market_listing_not_rejected` 带 state、未知
`market_listing_not_found`）；被拒闸重置 pending 待复审、
已过闸保留不重审，旧拒因进 `previous_failures` 留痕
（视图只认闭集内条目、有界20件、坏条目不回显），
`resubmit_count` 照实增、视图带 `resubmittable`；可顺带改
类目/接口地址，照提交同口径校验（坏类目
`unknown_market_category`、非 https
`listing_url_must_be_https`），落盘走草稿店
`update_record` 0600 写失败回滚。payload 带
`resubmitted_total`/`resubmit_is_publication=False`，市场页
被拒行加整改重提表单+已重提次数、计数行同口径，端点
`POST /cockpit/market/resubmit` 管理员专属未登录401、审计
`market_listing_resubmit` 只记名与结果不记 URL。

亲跑实数：基线先亲跑 2479/2479；app.py 1,111,059B
`8282fc18…`（不新增文件、发布清单仍65件）；verify.py
881,591B `ad88e4c6…` **2488/2488 exit=0**（2479→2488，
新增9项：待审/未知具名、坏类目/非https具名、重置被拒闸
保留已过闸+改类目地址+拒因留痕、重提后待审再重提具名、
登录墙、端点审计两次拒因历史、页表单计数、API计数、
清理撤回）。本地实起 PORT=9373：health200 sellable=0、
login200、未登录重提端点401。

边界：本地样本未部署，重提不等于上架/开通/可售，
`open/published/purchasable` 恒 False、`price` 恒 None，
买卖提现仍关死，生产六闸仍0/6、`deploy_allowed` 恒
False，`sellable=0、charging=false、purchasable=false、
price=null`，真数0/118未翻。

## 阿拉丁新源桥接处置（2026-12-29，骨架缺口6）

判定：新源过分类闸后只有 pending_bridge，桥到19行数据类型
或具名保留（INTERNAL_ONLY/HOLD带原因+释放条件）无处落，
未桥接静默堆积、保留无痕。本件只补本地样本桥接处置登记，
不入账不计数不采集不供给。

做了什么：`assign_aladdin_bridge` 处置闭集
bridged/internal_only/hold；桥行须照分类映射（10类→10行，
经济财政与劳动就业同桥 gdp_per_capita 来源标签保留），
错配具名 `bridge_data_type_mismatch` 带 expected、保留类
误桥具名 `category_retained_not_bridged`、gap行无映射不可桥
不凑数；人道/地理/文化/通用只许 internal_only、生物/新闻
只许 hold，保留须照处置闭集原因+释放条件（≤200字），
缺失具名拒绝；同处置 unchanged、改处置计
bridge_assignments 并留 previous，落盘草稿店 update_record
0600 写失败回滚；视图坏处置具名 bridge_invalid_named 不编
桥接成功，ledgered/counted/collected/supply_ready 恒 False。
payload 带 bridge_map/retained_categories/retain_reasons/
bridge_summary（四态计数闭合、bridge_is_ledger=False），
阿拉丁页桥接计数行+逐源处置列+处置表单，端点
`POST /cockpit/aladdin/bridge` 管理员专属未登录401、审计
只记处置与结果不记源名。

亲跑实数：基线先亲跑 2488/2488；app.py 1,119,527B
`0cafe33b…`（不新增文件、发布清单仍65件）；verify.py
884,967B `a356f0fe…` **2497/2497 exit=0**（2488→2497，
新增9项：错配具名、保留类误桥具名、保留无原因/释放条件
具名、桥接成功不入账+unchanged、登录墙、端点审计、页
表单计数、API汇总闭合、清理撤回；中途一跑 load≈8 端点类
25件偶发红，复跑全绿）。本地实起 PORT=9375：health200
sellable=0、login200、未登录桥接端点401。

边界：本地样本未部署，桥接登记不等于入账/计数/采集/供给
已接/上线，ledger 214卡/桥200/余14具名保留不变、三锁
0/19、生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 军师简报多源三角对账（2026-12-29，骨架缺口6）

判定：简报此前只登记一个输入源，仲裁链首步
multi_route_sources 无处补证据，单源简报预览也不具名
源不足，八维三角对账≥3源成口头。本件只补本地样本
证据源登记，不下判定、不执行、不上线。

做了什么：`junshi_brief_view` 证据源照实派生（旧行无
evidence_sources 照 source 派生、坏源具名
evidence_invalid_named 不编三角齐、重复去重），
triangulation_state 三态 insufficient_sources_named /
triangulation_ready（≥3个不同源）/ evidence_invalid_named，
带 evidence_missing_total；新简报登记即带首源。
`set_junshi_evidence` 闭集六输入增删：未知简报/闭集外源/
坏动作具名拒绝、已在/不在 unchanged、删最后一源具名
junshi_evidence_last_source_named，落盘草稿店 update_record
0600 写失败回滚、evidence_changes 照实增。预览带证据源/
缺数/三角态，源不足卡点具名入 blockers。payload 带
evidence_summary 三态计数闭合、evidence_is_verdict=False；
军师页证据列+计数行+逐件增删表单，端点
`POST /cockpit/junshi/evidence` 管理员专属未登录401、审计
只记源/动作/结果不记标题。源齐只等于可进仲裁队列，
verdict 恒待补、executed 恒 False、最终拍板归掌舵人。

亲跑实数：基线先亲跑 2497/2497；app.py 1,126,098B
`7c761d0a…`（不新增文件、发布清单仍65件）；verify.py
888,183B `9693cb48…` **2506/2506 exit=0**（2497→2506，
新增9项：源不足具名/坏值具名/第二源仍不足/登录墙/
端点源齐不判定/删源回不足/页表单计数/API汇总闭合/
清理撤回）。本地实起 PORT=9377：health200 sellable=0、
login200、未登录证据端点401。

边界：本地样本未部署，源齐不等于判定/执行/上线，
online 恒 False、strategist_api_sold 恒 False、军师真数
0/31、生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 总线路由 D1 写入预算（2026-12-29，骨架缺口6）

判定：D1 免费日写上限10万行是生存线、写闸70k预警/90k
熔断、08:00 CST重置，点火前先算预算；但路由登记此前无
写入估算，未预算路由静默堆积、逐事件写无处具名拦截。
本件只补本地样本预算登记，估算不等于生产计量，不注册
不部署不调用。

做了什么：`set_bus_route_d1_budget` 写模式闭集
batched_settlement/read_only_zero_write，per_event 具名
`bus_d1_per_event_writes_forbidden`；未知模式/坏行数/
超上限/只读非零/批量零/未知路由具名拒绝，同值
unchanged、改值计 d1_budget_changes，落盘草稿店
update_record 0600 写失败回滚。`bus_route_view` 三态
unbudgeted_named/budgeted/invalid_named，坏预算不编数、
视图恒 registered/deployed=False；`bus_d1_budget_summary`
三态计数闭合、估算总量/上限/预警/熔断/余量、状态
within_budget/warn_named/fuse_exceeded_named/
cap_exceeded_named，estimate_is_metering 恒 False。
预览未预算/超闸卡点具名入 blockers；payload 带
d1_write_modes/d1_budget_summary，总线页预算汇总行+
逐件预算列与表单，端点
`POST /cockpit/bus/routes/d1-budget` 管理员专属未登录
401、审计只记模式/行数/结果不记路由名。

亲跑实数：基线先亲跑 2506/2506；app.py 1,134,384B
`292e699f…`（不新增文件、发布清单仍65件）；verify.py
892,249B `bec7bad0…` **2515/2515 exit=0**（2506→2515，
新增9项：未预算具名/坏值具名/登记 unchanged/登录墙/
端点审计不记名/汇总阈值/页表单汇总/API闭合/清理撤回），
登记后复跑仍全绿。本地实起 PORT=9379：health200
sellable=0、login200、未登录预算端点401。

边界：本地样本未部署，预算估算不等于生产 D1 计量/路由
已注册/已部署，总线永不暴露、判定在会员总线只核验，
生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 数据炼金阶梯前置（2026-12-29，骨架缺口6）

判定：炼金草稿此前可跳层登记 L2-L5、预览只看档位深度，
同数据类型低层草稿缺失不具名，高层冒充可供。本件只补
本地样本阶梯前置派生，不开卖、不供给、不收费。

做了什么：`alchemy_draft_view` 逐件派生
prerequisite_levels/missing_prerequisite_levels/ladder_state
（ladder_prerequisites_present /
ladder_prerequisites_missing_named / ladder_invalid_named），
每层须同数据类型全部低层草稿齐备，坏层级/gap行具名
invalid，视图恒 price=None、purchasable/supply_ready=False
篡改行不能自称可售。payload 带 ladder_summary 三态计数
闭合 drafts_total、ladder_is_supply=False；预览带
missing_prerequisite_levels/ladder_ready，缺层卡点具名
`ladder_prerequisites_missing:L0,L1` 入 blockers，档位深度
判定不变。炼金页草稿表加阶梯前置列+计数行，页/API 同口径。

亲跑实数：基线先亲跑 2515/2515；app.py 1,137,912B
`129f07cf…`（不新增文件、发布清单仍65件）；verify.py
894,877B `81c6f69f…` **2522/2522 exit=0**（2515→2522，
新增7项：缺层具名/坏行具名/预览卡点/补低层后齐备/页
计数/API闭合/清理撤回）。本地实起 PORT=9381：health200
sellable=0、login200、未登录炼金API401。

边界：本地样本未部署，前置齐不等于供给就绪/开卖/上线，
transactions=0、三锁0/19、生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 大脑对齐草稿核实登记（2026-12-29，骨架缺口6）

判定：对齐草稿此前只有 pending_alignment、核实与否无处
落，未核实与已核实混排、预览不具名；亲查还抓到提交回包
误用炼金视图带 ladder_invalid。本件只补本地样本核实
登记，不写入、不回读、不对齐完成。

做了什么：`brain_draft_view` 逐件派生 verification_state
（unverified_named / verified_pending_alignment /
verification_invalid_named），written/readback/deployed
恒 False、篡改行不能自称入脑、炼金字段剔除；
`set_brain_draft_verification` 判定闭集 verified/unverified，
verified 须照证据种类闭集（primary_source /
artifact_readback / cross_check_triangulation /
helmsman_ruling）、缺证据/跨口径/未知具名拒绝、同判
unchanged、落盘草稿店 update_record 0600。预览未核实
卡点具名入 blockers；payload 带 verification_summary
三态计数闭合、verification_is_brain_write=False；大脑页
核实列+计数行+逐件表单，端点
POST /cockpit/brain/verification 管理员专属、审计只记
判定/证据/结果不记标题。

亲跑实数：基线先亲跑 2522/2522；app.py 1,145,613B
`15b28c5b…`（不新增文件、发布清单仍65件）；verify.py
898,812B `4541de43…` **2531/2531 exit=0**（2522→2531，
新增9项：未核实具名无ladder/坏判定具名/坏视图具名/
登录墙/端点不写入/unchanged降级/页表单计数/API闭合/
清理撤回）。本地实起 PORT=9383：health200 sellable=0、
login200、未登录大脑API401。

边界：本地样本未部署，核实登记不等于已写入/已回读/
已对齐/上线，embedding DEGRADED 脑写仍阻断、书办290/0，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 意义引擎查询多语言多法登记（2026-12-29，骨架缺口6）

判定：查询判重此前只认文本，同查询换语言/换方法被误拒，
与全语言并行+多法融合图纸冲突；预览同文多行静默取第一
件、降级方法不具名；查询行无 title/name，统一草稿管理
面具名无身份、撤回/改名/搜索够不着，误登记永久占位。
本件只补本地样本登记闭合，不检索、不编结果、不上线。

做了什么：判重改 text+language+method 三元组，同文多
语言多法照实登记、恰同三元组具名 duplicate；
`meaning_query_view` 逐件派生 query_state（pending_retrieval
/ query_invalid_named 坏语言方法状态具名）、method_state
与降级具名，executed/results 恒空篡改不能自称已检索；
payload 带 query_summary（待检索/坏行计数闭合、by_language/
by_method、distinct_texts、降级方法计数、
summary_is_retrieval=False）与 duplicate_rule。预览同文
多行具名 meaning_query_ambiguous_named 带候选，带
language/method 精确选一件，route_methods 逐法带状态、
semantic_embedding 降级具名入卡点，证据恒空 verdict
待补。草稿身份派生 `_draft_identity` 只对 meaning_queries
以 text 为身份，统一管理面搜索/撤回/改名可达，同文多行
occurrence 消歧、改名照三元组防撞。意义页汇总行+方法
状态/查询状态列，端点审计只记语言/方法/结果不记查询文。

亲跑实数：基线先亲跑 2531/2531；app.py 1,152,033B
`aab94043…`（不新增文件、发布清单仍65件）；verify.py
903,273B `497032c4…` **2542/2542 exit=0**（2531→2542，
新增11项：同文多语言多法/坏视图具名/预览歧义精确降级/
登录墙/端点歧义/端点精确审计无文/页汇总列/API汇总闭合/
草稿身份歧义/改名三元组/清理撤回；旧判重断言同步改
三元组口径；首跑 load 高端点类偶发红，复跑全绿）。
本地实起 PORT=9385：health200 sellable=0、login200、
未登录预览401。

边界：本地样本未部署，登记/汇总不等于已检索/链已交付/
上线，delivered=0、chain_closed=0、跨席盲测23/32未过
0.80、embedding DEGRADED，语义真数0/68，生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 三能力主归属逐引擎映射闭合（2026-12-29）

判定：三能力映射此前只有想象5/创作3/判断4计数，逐引擎
主归属未具名，双主归属/漏映射/次职重复计数静默。本件只补
本地样本映射闭合，不应用、不试跑、不定版。

做了什么：`ENGINE_ABILITY_MAP` 照 12 映射正本逐引擎登记
主归属+次职；`engine_ability_mapping_view` 派生闭合——
12 数据引擎恰一主归属、主计数 5/3/4 与声明闭合、次职
计数单列不重复计、其余14引擎不映射不合并；漏映射/双主
归属/未知引擎/坏能力/次职含主归属逐件具名 problems、
state=mapping_invalid_named 不编闭合。payload
three_abilities.ability_mapping、预览
ability_mapping_state、引擎页映射表同口径，
canonical/mapping_is_application/applied/trial_run 恒 False。

亲跑实数：基线先亲跑 2542/2542（首跑 load 高 2517/2542、
复跑全绿）；app.py 1,157,519B `ac57fc40…`（不新增文件、
发布清单仍65件）；verify.py 906,009B `4bac46e8…`
**2549/2549 exit=0**（2542→2549，新增7项：闭合5-3-4/
次职不计数/双主+漏映射具名/未知+坏+次职含主具名/API/
页/预览非应用），登记后复跑见下。
本地实起 PORT=9387：health200 sellable=0、login200。

边界：本地样本未部署，映射齐不等于已应用/试行已跑/
已定版/上线，run_ready 恒 False、盲评人未命名、预算未呈
掌舵人，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 协同办公预留面/分级运输派生（2026-12-29，骨架缺口6）

判定：通讯面通话 OFF_RESERVED 管理员同灰，但此前可登记
face=comms、tier=seconds 计划冒充 pending_event_wiring，
预览不具名预留、也不具名秒级分级现行2分钟轮询未证，
与图纸「先问实时分级、2分钟轮询不冒充真实时、通话
OFF_RESERVED」冲突。本件只补本地样本计划派生，不开通
通话、不接事件层、不部署。

做了什么：OFFICE_TIER_TRANSPORT 照现行运输派生三档
（seconds_tier_not_proven_named / minutes_tier_polling_2min_
not_realtime / batch_tier_polling_compatible_not_realtime，
polling_minutes=2、claim_realtime 恒 False）；
office_plan_view 逐件派生 state（通讯面
off_reserved_call_named、坏面/坏分级/坏种类
office_plan_invalid_named 带 problems、其余
pending_event_wiring）、face_state/reserved_named/
transport_state/blockers，applied/realtime/deployed 恒
False 篡改行不能自称实时；office_plan_summary 三态计数
闭合、预留/秒级/坏行计数、summary_is_realtime=False。
提交回包与落盘 state 照派生，预览带 plan_state/
transport_state 并把预留与分级卡点具名入 blockers，
payload plans/plan_summary/tier_transport 与办公页
汇总行+运输派生列同口径。

亲跑实数：基线先亲跑 2549/2549；施工后 verify
**2556/2556 exit=0**（2549→2556，新增7项：预留具名
非待接线/预览预留秒级卡点/三档运输派生/坏视图具名/
页汇总/API汇总闭合/清理撤回），登记后复跑见下。
本地实起 PORT=9389：health200 sellable=0、login200。

边界：本地样本未部署，派生齐不等于通话开通/事件层
接线/真实时/上线，通话 OFF_RESERVED 含管理员，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 许可计划区域前置派生（2026-12-29，骨架缺口6）

判定：许可计划此前原样回显、预览不分 A/B/C/D hold，
licence13 看似一揽子待签（A7 已生效、openalex/B/C/D
各自 hold），点火/首抓计划冒充 pending_signoff，篡改行
可自称已签核，种类与区域不配不具名。本件只补本地样本
区域前置派生，不签核、不点火、不首抓、不开卖。

做了什么：LICENCE_AREA_PREREQUISITES 四区照现况派生
（licence13 pending_signoff_holds_named 带四组 hold
具名、three_locks pending_locks_named 三锁0/19、
ignition/first_grab reserved_named 主席+掌舵人保留）；
licence_plan_view 逐件派生 state/prerequisite_state/
groups_touched/blockers，坏区/坏种类/禁止种类/种类区域
不配 licence_plan_invalid_named 带 problems，
applied/signed_off/ignited/deployed/blanket_signoff 恒
False 篡改行不能自称签核；submit 种类区域不配具名
licence_kind_area_mismatch 带 allowed_areas（签核草案
只 licence13、锁审计只 three_locks、证据草案可任意区
但点火/首抓派生预留具名）；licence_plan_summary 计数
闭合、预留/坏行计数、summary_is_signoff=False。预览带
plan_state/prerequisite_state/groups_touched 并把区域
卡点具名入 blockers，payload plans/plan_summary/
area_prerequisites 与许可页汇总行+区域前置列同口径。

亲跑实数：基线先亲跑 2556/2556；施工后 verify
**2565/2565 exit=0**（2556→2565，新增9项：种类区域
不配具名/点火预留具名非待签/三锁前置具名/预览卡点/
预留与坏视图具名/licence13 四组 hold 派生/页汇总/
API汇总闭合/清理撤回；首跑 cookie 变量名对齐后全绿），
登记后复跑见下。本地实起见下。

边界：本地样本未部署，派生齐不等于已签核/点火/首抓/
开卖/上线，三锁0/19、许可13 hold 不变，生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 网盘云端计划区域前置派生（2026-12-29，骨架缺口6）

判定：云端计划此前原样回显（payload 直接 list 原行），
种类与区域不配不具名（按钮设计可登记在 netdisk），
聊天投递主席未亲测、推送修复部署未证，聊天区计划冒充
pending_sync_verify 不具名，篡改行可自称
online_verified/deployed。本件只补本地样本区域前置
派生，不同步、不部署、不冒充云端现况已复查。

做了什么：CLOUD_AREA_PREREQUISITES 四区照亲验快照派生
（workbench/netdisk
snapshot_verified_2026_12_28_stale_recheck_named、
wiki_sync hourly_overwrite_not_realtime_named、
chat_awareness chat_delivery_unproven_named 带投递未亲测/
推送修复未证卡点）；cloud_plan_view 逐件派生
state/prerequisite_state/blockers，坏区/坏种类/禁止种类/
种类区域不配 cloud_plan_invalid_named 带 problems，
applied/online_verified/deployed/synced/
snapshot_is_current_state/claim_realtime/
buttons_carry_keys/cloud_overwrites_local 恒 False
篡改行不能自称已上线；submit 种类区域不配具名
cloud_kind_area_mismatch 带 allowed_areas（按钮设计只
workbench、上游合并只 netdisk、交接 wiki_sync/workbench、
同步 wiki_sync/netdisk/chat_awareness）；
cloud_plan_summary 计数闭合、聊天未证/坏行计数、
summary_is_online=False。预览带 plan_state/
prerequisite_state/problems 并把区域卡点具名入
blockers，payload plans/plan_summary/area_prerequisites
与云端页汇总行+区域前置列同口径，不新增文件、发布
清单仍65件。

亲跑实数：基线先亲跑 2565/2565（首跑 load 高
2529/2565、复跑全绿）；施工后 verify
**2574/2574 exit=0**（2565→2574，新增9项：种类区域
不配具名/聊天未证具名非上线/wiki每时不冒充真实时/
预览聊天卡点/快照陈旧与坏视图具名/netdisk账本派生/
页汇总/API汇总闭合/清理撤回），登记后复跑见下。
本地实起 PORT=9393：health200 sellable=0、login200、
未登录云端API401。

边界：本地样本未部署，派生齐不等于已同步/已上线/
云端现况已复查，快照2026-12-28晚亲验非现况跨日须
复查、聊天投递仍未亲测，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 运行矩阵线实物证据+等牌登记（2026-12-29，骨架缺口6）

判定：运行线此前只有 pending 登记、artifact 恒 None、无等牌，
双账分不出待补/空转/卡点，空槽挂等牌成口头；且席位闭集含
掌舵人/哨兵/引擎，真活可派给掌舵人席占线，与护生物CPU、
哨兵只审计、引擎经总线器官冲突。本件只补本地样本线证据/
等牌登记与工作席闸，不派单、不执行、不验收、不自销账。

做了什么：RUNTIME_WORK_SEATS 只 deeprhys/liudi，非工作席登记
具名 runtime_seat_not_work_seat 带 seat_role/allowed_work_seats。
runtime_line_view 逐件派生三态（实物证据待主席验收
artifact_evidence_registered_pending_chair_acceptance / 挂等牌
waiting_tag_named / 无实物 pending_no_artifact_named），坏矩阵/
坏席位/非工作席/刷件种类/坏证据/证据等牌同在
runtime_line_invalid_named 带 problems，dispatched/executed/
deployed/self_closed/artifact_is_acceptance 恒 False 篡改行
不能自称已验收。set_runtime_line_evidence 证据与等牌二选一
互斥（同给/都不给/超长/未知具名拒绝、同值 unchanged、改值
evidence_changes 照实增、落盘草稿店 update_record 0600 写失败
回滚），预览带 line_state/artifact/waiting_for 并把非证据态
具名入 blockers，line_summary 三态+坏行计数闭合
summary_is_acceptance=False。payload lines 照视图、页汇总行+
逐件证据/等牌表单、端点 POST /cockpit/runtime/evidence
管理员专属、审计只记 artifact/waiting 与结果不记标题/路径，
不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2574/2574；施工后 verify
**2585/2585 exit=0**（2574→2585，新增11项：掌舵人非工作席/
哨兵引擎非工作席/无实物具名/等牌具名/unchanged互斥坏值/
登录墙/端点待主席验收/坏视图具名/页汇总表单/API汇总闭合/
清理撤回），登记后复跑见下。本地实起 PORT=9395：health200
sellable=0、login200、未登录证据端点无 Origin 403（verify 内
带 Origin 登录墙401）。

边界：本地样本未部署，证据登记不等于主席验收/派单/执行/
实时调度/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 备份任务四证映射+保留域派生（2026-12-29，骨架缺口6）

判定：备份任务此前种类×目标任意配、解密验证与只留2份复核
与普通任务同登记 pending_proof，预览不具名保留域，篡改行
原样回显可自称已执行/四证已过；仓面开通不属四证也无处
具名，易凑证明数。本件只补本地样本映射派生，不同步、
不解密、不删旧包、不恢复。

做了什么：BACKUP_KIND_PROOFS 五种类照四证映射（sync→p1、
decrypt→p2 保留、keep2→p3 保留、entries→p4、warehouse
非四证只许 artifacts_warehouse），backup_task_view 逐件
派生 state/proof_id/reserved_named/blockers，坏目标/坏种类/
禁止种类/种类目标不配 backup_task_invalid_named 带
problems，executed/deleted/restored/deployed 恒 False、
proofs_passed 恒0、task_is_proof 恒 False。submit 不配
具名 backup_kind_target_mismatch 带 allowed_targets，保留
种类落盘 state=reserved_named；预览带 task_state/proof_id/
reserved_named 与种类卡点；payload tasks 照视图 +
task_summary 计数闭合 summary_is_proof=False + kind_proofs，
页汇总行+四证归属列。不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2585/2585；施工后 verify
**2594/2594 exit=0**（2585→2594，新增9项：种类目标不配
具名/解密保留具名/keep2复核保留不删/预览保留卡点/仓面
非四证与坏视图具名/同步证明派生/页汇总/API汇总闭合/
清理撤回），登记后复跑见下。

边界：本地样本未部署，登记不等于同步/解密/删除/恢复/
四证已过，四证仍0/4，生产六闸仍0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 图纸导航跨表对账（2026-12-29，骨架缺口6）

判定：图纸面表此前只自证分类/系统计数闭合，骨架挂载表另有
数据口/大类/预留三表；任一表漂移（重路径、数据口撞车、
预留面被激活、ready_production 被冒领）图纸面仍显闭合，
导航错位静默。本件只补本地样本跨表对账，不部署、不上线。

做了什么：blueprint_navigation_reconciliation_view 逐面核
id/label/path/system/class 与挂载一致，系统只四系统、类只
user/admin/internal/reserved，路径与数据口唯一，预留恰
teaching/matrix/call 三面 reserved_grey 不可激活，
ready_sample 31、ready_production 恒0，bus/会员地址/中心
换位恒 False；漂移逐件具名 navigation_drift_named 带
problems，不编闭合。payload navigation_reconciliation、
预览带 state（漂移入卡点）、图纸页对账汇总行、驾驶舱总览
面摘要同口径，reconciliation_is_deployment 恒 False。
不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2594/2594；施工后 verify
**2601/2601 exit=0**（2594→2601，新增7项：对账闭合/
重路径+第五系统漂移具名/预留激活+ready_production 漂移
具名/预览对账不部署/页汇总/API闭合/清理撤回），登记后
复跑见下。本地实起 PORT=9399：health200 sellable=0、
login200、未登录图纸API401。

边界：本地样本未部署，对账齐不等于部署/上线/面数即开发，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 两内部群本人免打扰（2026-12-29，骨架缺口6）

判定：左栏徽标此前普通未读与@提及同显、无免打扰，吵的群
只能全标已读丢未读。本件只补本地样本本人免打扰：只压徽标
普通未读，未读照计、@提及仍显徽标，不接通知、不实时。

做了什么：GroupMessageStore 落盘 v4→v5 新增 muted（本人×
群 muted_at，旧 v1–v4 文件兼容读、坏成员具名 corrupt、
0600 原子落盘写失败回滚）；muted_own/set_muted 同态
unchanged、他人他群不受影响；groups_payload 逐群
muted_own + mute_scope/mute_is_notification=false，群页
免打扰行+表单，端点 POST /cockpit/groups/<id>/mute
管理员专属、动作闭集 mute/unmute、审计只记群/动作/结果。
groups_unread_badge 新增 muted_per_group/badge_per_group/
badge_total/muted_suppressed_total（免打扰群徽标只计提及
未读，unread_total 照实不变），左栏大类徽标改 badge_total
页显压下数。隐私导出带 muted_own_by_group/total，本地
删除 purge 带 mutes_removed/group_mutes_removed。不新增
文件、发布清单仍65件。

亲跑实数：基线先亲跑 2601/2601；施工后 verify
**2612/2612 exit=0**（2601→2612，新增11项：登录墙/
未读提及前提/端点徽标提及破免打扰/本人专属/unchanged
坏值具名/页表单/API同口径/左栏徽标压下/审计只记动作/
v5落盘+v4兼容+坏行具名+purge/清理取消撤回；旧 v4 版本
断言两处同步改 v5），登记后复跑见下。本地实起
PORT=9401：health200 sellable=0、login200、未登录免打扰
端点无 Origin 403（verify 内带 Origin 登录墙401）。

边界：本地样本未部署，免打扰不等于通知已接/实时/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 万物接口端点待核验到期（2026-12-29）

判定：端点登记后此前无限期 pending_verify，半年前的
手脚预览照旧放行、旧行无时刻也冒充新鲜。本件只补
本地样本核验窗到期+续核验登记，不接通、不执行。

做了什么：register_thing 落 registered_at/
verify_expires_at（30天窗）/verify_renewals，撤销同名
重登重置窗；thing_endpoint_view 逐件派生 verify_state
（pending_verify/verify_expiring_soon临期7天/
verify_expired_named/verify_window_invalid_named坏窗/
revoked_named），旧行无时刻、窗长被篡改具名坏窗不编
新鲜，connected/key_stored/key_in_bus/bus_exposed
恒 False 篡改不能自称已接通。preview 过期具名
thing_verify_expired、坏窗 thing_verify_window_invalid
拦截 executed=False，临期照预览带到期/剩余。
renew_thing_verification 只在临期/过期/坏窗开新30天窗
（太早 unchanged 不滚窗、已撤销/未知具名、落盘草稿店
写失败回滚），续窗不等于已核验。things_payload 带
ttl/临期/过期/坏窗计数与 next_verify_expiry，万物页
核验窗列+计数行+续核验表单，端点
POST /cockpit/things/verify-renew 管理员专属、审计只记
结果不记地址。不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2612/2612（首跑 load 高偶发红、
复跑全绿）；施工后 verify **2622/2622 exit=0**
（2612→2622，新增10项：过期具名拦预览/临期具名/
旧行篡改坏窗具名/页表单计数/API计数闭合/登录墙/
端点续窗审计/太早 unchanged/已撤销具名/清理计数），
登记后复跑见下。本地实起 PORT=9403：health200
sellable=0、login200、未登录续核验端点401。

边界：本地样本未部署，续核验不等于已核验/已接通/
执行/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 外观本人预设（2026-12-29，骨架验收缺口6）

判定：皮肤/玻璃/光/旋转/星点此前只有一份当前值，调好
一套想换另一套只能逐项重调、旧搭配全丢。本件只补本地
样本本人预设保存/应用/删除，不部署、不上线。

做了什么：APPEARANCE_PRESET_KEYS 只视觉五项（锁屏/提醒/
自动锁不进预设、应用不改它们），本人隔离、每人至多
10件、名1–24字；save 同值 unchanged、同名异值更新、
满额具名 appearance_preset_limit_reached、坏名具名；
apply 未知具名 appearance_preset_not_found、篡改行
preset_invalid_named 不应用、同值 unchanged；delete
未知具名。三操作落盘偏好店新段 appearance_presets
（主人哈希、state_store 白名单校验、0600、写失败回滚），
原始 user_id 不落盘。appearance_payload 带 presets/
presets_total/max/scope，页预设表+保存/应用/删除表单，
端点 POST /cockpit/appearance/presets/{save,apply,delete}
管理员专属、审计只记动作与结果不记预设名。隐私导出
account 段带 appearance_presets_own，本地删除清本人
预设带 presets_removed。不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2622/2622；施工后 verify
**2633/2633 exit=0**（2622→2633，新增11项：登录墙/
保存端点审计/unchanged坏名未知/应用只恢复视觉五项/
本人隔离/篡改具名/上限具名/页表单计数/API闭合/
导出删除本人/清理删除），登记后复跑见下。本地实起
PORT=9405：health200 sellable=0、login200、未登录
预设端点401。

边界：本地样本未部署，预设不等于皮肤资产已接/上线，
中心大脑永不换，生产六闸仍0/6、deploy_allowed 恒
False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 本人通知偏好（2026-12-29，骨架缺口6）

判定：群@提及/对话答案/ERP到期/安全复核/会员期限/系统
公告此前无偏好面，通知一接只能全开吵人或全关漏事，
免打扰时段无处设。本件只补本地样本偏好登记，不投递、
不发邮件、不推送、不上线；避开连刷的预设/到期/免打扰
群徽标/计划派生件。

做了什么：NOTIFICATION_CATEGORIES 闭集六项，默认提及/
对话/会员/系统开、ERP/安全关；免打扰时段本人自设
quiet_enabled+quiet_start/quiet_end（HH:MM 校验、起止
相同具名 notification_quiet_window_empty_named）。
update_notification_preferences 类别闭集外具名
unknown_notification_category、坏布尔/坏时段具名拒绝、
同值 unchanged、落盘 user_settings 主人哈希（state_store
白名单校验 notifications 形状、0600、写失败回滚），
原始 user_id 不落盘。视图篡改行
notifications_invalid_named 不编计数，channel 恒
in_app_only、email_wired/push_wired/delivery_wired/
preference_is_delivery 恒 False。设置页通知偏好卡+
表单、settings payload/API notifications 同口径，端点
POST /cockpit/settings/notifications 管理员专属、审计
只记开启计数与结果。隐私导出 account 段带
notifications_own，本地删除清本人设置连带偏好回默认。
不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2633/2633；施工后 verify
**2642/2642 exit=0**（2633→2642，新增9项：登录墙/
端点审计/unchanged坏值/本人隔离/篡改具名/页表单计数/
API闭合/导出删除本人/清理恢复），登记后复跑见下。
本地实起 PORT=9407：health200 sellable=0、login200、
未登录通知偏好端点401。

边界：本地样本未部署，偏好登记不等于已通知/投递已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 本人常用面收藏（2026-12-29，骨架缺口6）

判定：左栏六大类34面此前无本人钉面，常用面每次翻大类
找；收藏记忆大类只是面归位不是本人收藏。本件只补本地
样本钉/取消，不开通预留面、不改权限、不部署；避开连刷
的通知偏好/外观预设/计划派生件。施工中抓到真坑：骨架
POST 总闸把 pins 端点当设计接入 403 拦下，已在总闸内
具名分支（本地偏好非设计接入）。

做了什么：pinned_faces 本人隔离至多8件、顺序照钉序；
预留面（知识教学/矩阵/通话）具名
face_reserved_not_pinnable_named 不可钉，未知面/坏动作/
满额具名拒绝，同态 unchanged。落盘 user_settings 主人
哈希（state_store 白名单校验面 id 列表有界唯一、0600、
写失败回滚），原始 user_id 不落盘。篡改行
pinned_faces_invalid_named 不编计数，pin_is_activation
恒 False、reserved_pinnable 恒 False。左栏页常用面区+
钉/取消表单、left-rail payload/API 与 settings payload
pinned_faces 同口径，端点
POST /cockpit/skeleton/left-rail/pins 管理员专属、审计
只记动作与结果。隐私导出 account 段带
pinned_faces_own，本地删除清本人钉面。不新增文件、
发布清单仍65件。

亲跑实数：基线先亲跑 2642/2642；施工后 verify
**2652/2652 exit=0**（2642→2652，新增10项：登录墙/
端点审计/unchanged预留未知/本人隔离/篡改具名/上限
具名/页表单计数/API闭合/导出删除本人/清理取消），
登记后复跑见下。本地实起见下。

边界：本地样本未部署，钉面不等于开通/激活/上线，预留
3面仍 OFF_RESERVED 管理员同灰，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 左栏34面搜索（2026-12-29补，骨架缺口6）

判定：钉面只方便已知的面，找面此前只能逐个翻六大类，
预留/内部面混排看不出状态。本件只补本地样本面搜索
派生，不开通、不激活、不部署；避开连刷的常用面收藏/
通知偏好/外观预设件。

做了什么：search_blueprint_faces 关键词（id/标签/路径/
系统/类/大类中英照实匹配、大小写不敏感、≤64字）+
大类六闭集/类四闭集/系统四闭集筛选，坏筛选/超长/
非文本具名拒绝 matched_total=None 不静默全量，空结果
named_empty_no_face_match；逐件 state 预留
reserved_grey_named/管理员面 admin_face_named/用户面，
pinned_own 照本人钉面派生（钉面坏行 None 不编），
by_category/by_class/by_system 三路计数闭合
matched_total，search_is_activation/reserved_openable
恒 False。左栏页搜索表单+结果列（预留面只显灰不给
链接）、left-rail payload/API face_search 同口径，
坏筛选页/API 400 具名，审计查询值脱敏不入链。
不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2652/2652；施工后 verify
**2661/2661 exit=0**（2652→2661，新增9项：登录墙/
关键词预留灰/筛选计数闭合/坏筛选具名/空具名/页表单
预留无链接/API钉面闭合/坏筛选400/清理取消；首跑
load≈8.9 端点类56件偶发红、复跑全绿），登记后复跑
见下。本地实起见下。

边界：本地样本未部署，搜索不等于开通/激活/上线，
预留3面仍 OFF_RESERVED 管理员同灰，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 本人对话未发送草稿（2026-12-29，骨架验收缺口6）

判定：底部输入此前刷新/切面即丢未发送私密原文，群草稿
已有、对话草稿无，长问打一半全丢。本件只补本地样本本人
草稿保存/清除，不发送、不排队、不接引擎。

做了什么：user_settings 新增 dialogue_draft（文本≤2000字
+对象+附件+7天窗），本人隔离、落盘主人哈希白名单0600
写失败回滚，原始 user_id 不落盘；空/超长/未知对象/预留
对象（矩阵/通话）/未知附件具名拒绝，同文同对象 unchanged
不滚过期，过期 dialogue_draft_expired_named 原文不回显
不复活，篡改行 dialogue_draft_invalid_named。底部输入页
预填草稿文本/对象/附件+保存/清除表单，input payload/API
dialogue_draft 同口径，端点 POST
/cockpit/skeleton/input-draft 管理员专属、审计只记动作
与结果不记原文；发送登记成功且同文自动清草稿
draft_cleared，异文不动。隐私导出只带草稿元数据不带
原文，本地删除清本人草稿。sent/queued/draft_is_sent/
engine_wired 恒 False。不新增文件、发布清单仍65件。

亲跑实数：基线先亲跑 2661/2661；施工后 verify
**2672/2672 exit=0**（2661→2672，新增11项：登录墙/
端点审计不记原文/unchanged坏值/本人隔离/过期具名/
篡改具名/页预填表单/API闭合/发送同文清/导出删除本人/
清理清除），登记后复跑见下。本地实起见下。

边界：本地样本未部署，草稿不等于已发送/已排队/引擎
已接线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 本人账号安全活动（2026-12-29，骨架验收缺口6）

判定：设置面此前只显活跃会话数，登录成功/失败/锁定/
登出/撤销无本人可见历史，异常登录无处核对。本件只补
本地样本活动账，不改鉴权判定、不放行、不锁定。

做了什么：user_settings 新增 security_activity，事件
闭集七类（login_success/login_failed/login_locked/
logout/session_revoked/other_sessions_revoked/
admin_sessions_revoked），只记 kind/at/count，有界50件
只留最近，本人隔离、落盘主人哈希白名单0600写失败回滚，
原始 user_id/邮箱/IP/密码/令牌永不入账；闭集外/坏计数
具名拒绝，篡改行 security_activity_invalid_named 不编
计数。真实事件接线：已知管理员邮箱登录成功/失败/锁定、
登出、本人撤销单会话/其它会话、管理员撤销目标会话；
未知邮箱失败不建账防枚举。设置页活动卡+settings API
security_activity 同口径，by_kind 计数闭合 events_total；
隐私导出带本人活动、本地删除清本人活动带
security_activity_removed。formal_auth_connected/
activity_is_production_auth 恒 False。不新增文件、
发布清单仍65件。

亲跑实数：基线先亲跑 2672/2672；施工后 verify
**2684/2684 exit=0**（2672→2684，新增12项：登录墙/
真登录事件未知邮箱不建账/坏值具名/本人隔离/有界50/
管理员撤销目标/篡改具名/页卡计数/API闭合/撤销其它
端点/导出删除本人/清理恢复），登记后复跑见下。
本地实起见下。

边界：本地样本未部署，活动账不等于正式鉴权已接/
上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## ERP工单周期规则（2026-12-29补，骨架验收缺口6）

判定：标签有「周期单」却无周期规则/下次发生日，周期单
只能靠克隆手工重拟、到期后下次何时无处算。本件只补本地
样本规则登记与下次发生派生，不自动建单、不提醒、不执行。

做了什么：ERP_RECURRENCE_RULES 闭集 none/daily/weekly/
monthly+间隔1..12+可选截止日（不早于锚、至多5年），锚=
期限日，无期限设周期具名 erp_recurrence_requires_due_date；
erp_recurrence_view 派生 next_occurrence/days_until_next/
missed_total/upcoming至多3次，月规则保锚日月末钳位
（1月31日→2月28日→3月31日不漂移），截止后
recurrence_ended_named、坏规则/间隔/截止
recurrence_invalid_named 带 problems、有规则无期限
recurrence_missing_due_date_named、已取消不计周期，
auto_create/reminder_wired/recurrence_is_execution 恒
False。同值 unchanged、落盘草稿店 update_record 0600
写失败回滚；克隆清周期（期限已清锚不存在）；历史时间线
带 recurrence_set；payload 逐件 recurrence_view+筛选
recurrence（none/daily/weekly/monthly/invalid）+计数+
汇总 recurring/invalid/ended，页周期列+逐件表单+筛选，
CSV 带 recurrence 五列，端点 POST /cockpit/erp/recurrence
管理员专属、审计只记结果与状态。不新增文件、发布清单
仍65件。

亲跑实数：基线先亲跑 2684/2684；施工后 verify
**2697/2697 exit=0**（2684→2697，新增13项：登录墙/
无期限具名/周周期下次+错过3次/坏值具名/月末钳位+
截止结束/篡改具名/筛选计数历史/端点审计今日到期/
页表单链接/CSV列/克隆清周期/已取消具名/清理；中途
一红定位克隆标题同匹配搜索词计数3，修断言后全绿），
登记后复跑见下。本地实起 PORT=9417：health200
sellable=0、login200、未登录周期端点401。

边界：本地样本未部署，周期登记不等于自动建单/提醒/
执行/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 两内部群定时发送登记（2026-12-29，骨架验收缺口6）

判定：群草稿只有一份且无发送时刻，想约个钟点发只能守着
时钟；到期后也无处具名。本件只补本地样本定时登记与到期
派生，不真发、不实时、不部署。

做了什么：app.py 1,293,228B sha256 d89b0505…（不新增
文件、发布清单仍65件）。群消息店落盘 v5→v6 新增
scheduled（本人×群至多20件、发送时刻须在未来且至多30天
后，过去/太远/坏时刻/空文/超长/未知群/非成员具名拒绝，
同文同时 unchanged 不重复登记）；旧 v1–v5 文件兼容读、
坏成员/坏件具名 corrupt、0600 原子落盘写失败回滚。
scheduled_own 逐件派生 pending_scheduled /
due_named_not_sent（到期只具名、sent/auto_send_wired 恒
False，自动发送未接不冒充已发）、pending/due 计数闭合、
next_send_at；取消只认本人清单，他人 id 具名
scheduled_not_found_own 不泄存在。groups_payload 逐群
scheduled_own + scheduled_scope/scheduled_is_sent=False；
群页定时区+登记表单（分钟后）+逐件取消表单；端点
POST /cockpit/groups/<id>/scheduled 管理员专属、动作闭集
schedule/cancel、审计只记群/动作/结果不记原文。隐私
导出带 scheduled 计数不带原文，本地删除 purge 带
scheduled_removed/group_scheduled_removed。

亲跑实数：基线先亲跑 2697/2697（首跑一处偶发红、复跑
全绿）；施工后 verify.py 974,892B 8c529f00…
**2707/2707 exit=0**（2697→2707，新增10项：登录墙/
登记 unchanged/具名拒绝/到期具名不发+他人不可见不可
取消/端点审计不记原文/页表单计数/API同口径/导出计数
不带原文/落盘v6+v5兼容+坏行具名+purge/清理取消；旧
版本断言三处同步改 v6），登记后复跑见下。本地实起
PORT=9419：health200 sellable=0、login200、未登录定时
端点无 Origin 403（verify 内带 Origin 登录墙401）。

边界：本地样本未部署，定时登记不等于已发送/自动发送已
接/实时/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 两内部群投票（2026-12-29，骨架验收缺口6）

判定：两内部群此前只能靠消息争论，团队偏好无处计票；
结果若冒充裁定又越掌舵人终裁。本件只补本地样本群投票
登记与计票派生，不实时、不部署，结果不等于裁定。

做了什么：app.py 1,317,068B sha256 97af34ac…（不新增
文件、发布清单仍65件）。群消息店落盘 v6→v7 新增 polls
（每群至多20件、问题≤200字、选项2–6个各≤60字不重复，
空/超长/选项数/重复/未知群/非成员具名拒绝，同发起人
同题同选项进行中 unchanged）；旧 v1–v6 文件兼容读、坏
件具名 corrupt、0600 原子落盘写失败回滚。计票逐读派生
不存计数，篡改计数冒充不了结果；投票可改、同票
unchanged、坏下标/未知/坏 id 具名，关闭只认发起人
（他人具名 poll_not_creator_named）、已关闭投票具名
poll_closed_named、删除只认发起人且只删已关闭（进行中
具名 poll_open_not_deletable_named 防中途抹票）。关闭
派生 outcome：唯一最高票 closed_winner_named、平票
closed_tie_named、零票 closed_no_votes_named，胜出只在
唯一非零最高时具名；result_is_decision 恒 False。
groups_payload 逐群 polls + poll_scope/
poll_result_is_decision=False；群页投票区+发起表单
（每行一选项）+逐件投票/关闭/删除表单；端点
POST /cockpit/groups/<id>/polls 管理员专属、动作闭集
create/vote/close/delete、审计只记群/动作/结果不记问题
原文。隐私导出带发起/投票计数不带问题原文，本地删除
purge 带 polls_removed/poll_votes_removed/
group_polls_removed/group_poll_votes_removed。

亲跑实数：基线先亲跑 2707/2707；施工后 verify.py
981,953B a35b8300… **2718/2718 exit=0**（2707→2718，
新增11项：登录墙/创建 unchanged/具名拒绝/投票改票
unchanged/平票零票具名/端点审计不记问题/页表单计数/
API同口径/导出计数不带问题/落盘v7+v6兼容+坏行具名
+purge/清理关闭删除；旧版本断言四处同步改 v7、旧兼容
构造两处补 pop polls），登记后复跑见下。本地实起
PORT=9421：health200 sellable=0、login200、未登录投票
端点401。

边界：本地样本未部署，投票结果不等于裁定/执行/实时/
上线，掌舵人终裁不变，生产六闸仍0/6、deploy_allowed
恒 False，sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。


## 数据类型本人关注清单（2026-12-29，骨架缺口6）

判定：19行数据类型此前只有深选配额选择，用户想盯某类
（含 gap 灰行等补桥、许可受阻行）只能占深选名额或无处
记，关注与已选/已购混为一谈。本件只补本地样本本人关注
/取消，不占配额、不开通供给、不投递通知。

做了什么：app.py 1,323,760B sha256 3ef55ef4… +
state_store.py 21,926B 27b93456…（不新增文件、发布清单
仍65件）：user_settings.data_watchlist 本人隔离至多10件
照关注序，set_data_watch 动作闭集 watch/unwatch，未知
类型/坏动作具名拒绝、同态 unchanged、满额具名
data_watchlist_limit_reached，落盘主人哈希（state_store
白名单校验类型 id 列表有界唯一、0600、写失败回滚），
原始 user_id 不落盘。data_watchlist_view 逐件派生
watch_state（bridged_watched / gap_watched_named /
gap_license_blocked_watched_named）+ chain_blocked_at，
bridged/gap 计数闭合 watched_total，篡改行
data_watchlist_invalid_named 不编计数，watch_is_selection/
consumes_deep_quota/notification_delivery_wired/
supply_ready 恒 False。data_types_payload own_watchlist、
数据类型页本人关注列+逐行关注/取消表单+汇总行同口径，
端点 POST /data-types/watch 管理员专属、审计只记动作与
结果。隐私导出 account 段带 data_watchlist_own，本地
删除清本人关注。

亲跑实数：基线先亲跑 2718/2718；施工后 verify.py
986,200B 25321be6… **2729/2729 exit=0**（2718→2729，
新增11项：登录墙/端点审计/gap与许可具名/unchanged
未知/本人隔离/篡改具名/上限具名/页表单计数/API闭合/
导出删除本人/清理恢复），登记后复跑见下。本地实起
PORT=9423：health200 sellable=0、login200、未登录关注
端点401。

边界：本地样本未部署，关注不等于已选/已购/供给就绪/
通知已投递/上线，gap 行仍灰、许可受阻不变、三锁0/19，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 数据类型对比视图（2026-12-29，骨架缺口6）

判定：19行数据类型此前只能逐行看，深选配额有限
（入门1/中级5）时选哪类无处并排比桥接/卡数/链卡点/
档位深度/已选人数，gap灰行与许可受阻混在表里靠眼扫。
本件只补本地样本只读对比派生，不推荐、不深选、不占
配额、不开通供给。

做了什么：app.py 1,333,810B sha256 3a6a4a55…（不新增
文件、发布清单仍65件）：data_type_compare_view 2–4类
并排，逐件派生 state/cards/authority/coverage/
license_blocked/chain_blocked_at/blockers/stages_done/
selectable_sample/已选人数（已存/样本）/本人已选/本人
关注/本人深度/depth_by_tier（bridged 入门深选配额内
deep、高级 deep_api；gap/许可受阻具名不可选），
bridged/gap/许可计数与 cards_total 闭合，differences
六字段逐项具名是否不同；无请求 named_empty、件数外/
重复/未知/坏 id 具名拒绝 compared_total=None 不编数，
compare_is_recommendation/compare_is_selection/
consumes_deep_quota/supply_ready 恒 False。payload
compare、数据类型页四下拉对比表单+对比表+汇总行同
口径（重复 query 键被 url_guard 具名拒绝，故表单用
compare1..4 下拉、API 亦认 compare=a,b），坏对比
页/API 400 具名，审计只记 query 键名不记类型 id。

亲跑实数：基线先亲跑 2729/2729；施工后 verify.py
991,595B 253142dc… **2740/2740 exit=0**（2729→2740，
新增11项：登录墙/桥接gap许可闭合/差异具名/本人已选
关注深度/具名拒绝/空与解析/页表单计数/API闭合/坏
对比 API400/页400/API空具名；中途一红定位重复
compare 键被 url_guard 拦，改四下拉后全绿），登记后
复跑见下。本地实起 PORT=9425：health200 sellable=0、
login200、未登录对比 API401。

边界：本地样本未部署，对比不等于推荐/已选/已购/供给
就绪/上线，gap 行仍灰、许可受阻不变、三锁0/19，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 本人媒体源编辑（2026-12-29，骨架验收缺口6）

判定：自添加媒体源登记错名/错类/错地址此前只能删除重登，
核验态与登记历史全丢。本件只补本地样本本人编辑，不核验、
不接通、不部署；避开连刷的数据对比/关注/群投票件。

做了什么：app.py 1,338,565B sha256 b6515741…（不新增
文件、发布清单仍65件）：edit_own_media_source 只认本人行
（他人/未知同具名 media_source_not_found 不泄存在），照
登记同口径校验（种类闭集、名≤60、https、URL 不带凭证/
敏感 query），本人同名异源具名 source_name_duplicate，
同值 unchanged 不滚计数；改动重置 pending_verify、
connected/key_stored/key_in_bus 恒 False、edits 照实增，
edit_is_verification 恒 False，落盘草稿店写失败整行回滚。
媒体页逐源编辑表单（新名/种类预选/地址）+edits 显示，
端点 POST /cockpit/media/sources/edit 管理员专属未登录
401、审计只记结果不记源名/URL。

亲跑实数：基线先亲跑 2740/2740；施工后 verify.py
996,431B b2fbe8cd… **2748/2748 exit=0**（2740→2748，
新增8项：登录墙/端点审计不记名址/unchanged坏值具名/
本人隔离/同名具名/页表单/API闭合/清理删除），登记后
复跑见下。本地实起 PORT=9427：health200 sellable=0、
login200、未登录编辑端点401。

边界：本地样本未部署，编辑不等于已核验/已接通/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 本人设备登记（2026-12-29，骨架缺口6）

判定：档位有设备配额、本人配额面只显已用/剩余数字，却无
本人设备清单，名额被哪台占、换机先撤哪台无处核对。本件
只补本地样本登记/撤销，不接通、不核验、不远程控制；避开
连刷的媒体编辑/数据对比/关注件。

做了什么：app.py 1,347,576B sha256 e9b3404b… +
state_store.py 23,686B 54da5c42…（不新增文件、发布清单
仍65件）：own_devices 本人隔离至多10件，种类闭集
phone/tablet/computer/watch/tv/robot/other、名≤40字本人
唯一；set_own_device 登记/撤销，坏动作/坏名/闭集外种类/
同名异类具名拒绝、同名同类 unchanged、撤销未知 unchanged，
照档位设备配额闸（入门2台达限具名
own_device_quota_reached_named、管理员无限样本上限10），
落盘 user_settings 主人哈希（state_store 白名单校验
name/kind/registered_at、0600、写失败回滚），原始 user_id
不落盘。视图 by_kind 计数闭合、remaining/at_quota/
over_quota 派生，篡改行 own_devices_invalid_named 不编数，
connected/verified/remote_control_wired/
registration_is_connection 恒 False，序列号/地址永不登记。
设置页设备卡+登记/撤销表单、settings payload/API
own_devices 同口径，端点 POST /cockpit/settings/devices
管理员专属未登录401、审计只记动作与结果不记设备名。
隐私导出带紧凑 own_devices_own（全视图曾使导出包
package_json 超8192 body闸致复验端点两红，改紧凑段修回、
不放宽安全闸），本地删除清本人设备带 own_devices_removed。

亲跑实数：基线先亲跑 2748/2748（首跑 load≈8.1 安全活动
API 一处偶发红、复跑全绿）；施工后 verify.py
1,000,882B 9e74171c… **2758/2758 exit=0**（2748→2758，
新增10项：登录墙/端点审计不记名/unchanged坏值具名/
本人隔离/档位配额闸/篡改具名/页表单计数/API闭合/
导出删除本人/清理撤销；中途导出包复验两红定位 body闸，
紧凑段修后全绿），登记后复跑见下。本地实起 PORT=9429：
health200 sellable=0、login200、未登录设备端点401。

边界：本地样本未部署，登记不等于已接通/已核验/可远程
控制/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 本人MCP/API访问登记（2026-12-29）

判定：会员开关含 MCP/API 同开关、用户钥匙用户层、总线只
核验，但此前本人无访问清单，令牌给谁用、什么范围、何时
到期、泄露后撤销哪件全无处核对。本件只补本地样本元数据
登记/撤销/轮换，不签发、不开通、不部署；避开连刷的设备
登记/媒体编辑/数据对比件。

做了什么：app.py 1,360,988B sha256 fb1efb6d… +
state_store.py 26,555B 99a94f8a…（不新增文件、发布清单
仍65件）：api_access_grants 本人隔离至多10件，标签≤40字
本人唯一，范围闭集 data_read/mcp_read/usage_read，预留
matrix_social/call/strategist_api 具名
api_access_scope_reserved_named 拒绝不开，未知范围/坏到期
窗（只7/30/90天）/坏标签/坏动作具名拒绝、同态 unchanged、
同名异范围具名拒绝、撤销后同名重登 rotations 照实增、
轮换只改到期窗改范围具名拒绝。视图逐件派生
pending_issuance_named/expiring_soon_named/expired_named/
revoked_named，计数与 by_scope 闭合，篡改行
api_access_invalid_named 不编数，token_value_issued/
stored/echoed、bus_verification_wired、scope_is_permission、
registration_is_issuance 恒 False，令牌值永不签发/不存/
不回显。落盘 user_settings 主人哈希（state_store 白名单
校验标签/范围/窗长/撤销时刻、0600、写失败回滚），原始
user_id 不落盘。设置页访问卡+登记/撤销/轮换表单、settings
payload/API api_access 同口径，端点
POST /cockpit/settings/api-access 管理员专属未登录401、
审计只记动作与结果不记标签。隐私导出紧凑 api_access_own
（全段曾使导出包 package_json 超8192 body闸致复验端点
两红，改紧凑段修回、不放宽安全闸），本地删除清本人登记
带 api_access_removed。

亲跑实数：基线先亲跑 2758/2758；施工后 verify.py
1,007,077B d0e3ab7a… **2769/2769 exit=0**（2758→2769，
新增11项：登录墙/端点审计不记标签/预留未知坏值具名/
本人隔离/到期状态具名/轮换撤销重登/篡改具名/页表单
计数/API闭合/导出删除本人/清理撤销；中途导出包复验
两红定位 body闸，紧凑段修后全绿），登记后复跑见下。
本地实起 PORT=9431：health200 sellable=0、login200、
未登录访问端点401。

边界：本地样本未部署，登记不等于已签发/总线已核验/
权限已开通/上线，预留范围仍关，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## ERP工单附件元数据（2026-12-29）

判定：工单此前无附件清单，证据/截图/表格只能在备注口头提，
接手人核对不了是哪件、多大、哈希对不对。本件只补本地样本
元数据登记/移除，不上传、不存储文件内容、不下载；避开连刷的
MCP/API登记/设备登记/媒体编辑件。

做了什么：app.py 1,377,064B sha256 469b9cc6…（不新增文件、
发布清单仍65件）：ERP_ATTACHMENT_KINDS 闭集 document/image/
spreadsheet/archive/other，每单至多10件、单件至多100MiB、
合计至多200MiB，名≤80字不带路径，可执行扩展名具名
erp_attachment_executable_forbidden_named 拒绝，可选 sha256
64位十六进制；同名同值 unchanged、同名异值具名拒绝、移除
未知具名、已取消具名拒绝，落盘草稿店 update_record 0600
写失败回滚。视图逐件派生 attachments_registered/
named_empty_no_attachments/attachments_invalid_named（篡改
带 content 字段/可执行名具名、计数 None 不编数），by_kind
计数闭合，content_stored/upload_wired/download_wired/
registration_is_storage/registration_is_verification 恒
False。筛选 attachments=none/has/invalid 闭集、attachment_
counts、汇总 attachments_total/with_attachments/bytes，历史
attachments_set，克隆清附件，页附件列+登记/移除表单+筛选，
CSV 带 attachments 四列，端点 POST /cockpit/erp/attachments
管理员专属、审计只记动作与结果不记文件名。

亲跑实数：基线先亲跑 2769/2769；施工后 verify.py
1,013,562B 8c845159… **2781/2781 exit=0**（2769→2781，
新增12项：登录墙/登记 unchanged/具名拒绝/篡改具名/筛选
计数历史/端点审计不记名/页表单链接/API闭合/CSV列/克隆清/
已取消具名/移除清理），登记后复跑见下。本地实起
PORT=9433：health200 sellable=0、login200、未登录附件端点
无 Origin 403（verify 内带 Origin 登录墙401）。

边界：本地样本未部署，登记不等于文件已上传/已存储/已核验/
可下载/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、price=null，
真数0/118未翻。

## 三能力盲评人提名登记（2026-12-29）

判定：三能力试行盲评人未命名、主席提名四人+预算呈掌舵人
此前无处落，提名/同意/任命混为一谈。本件只补本地样本提名
登记，不任命、不邀约、不跑试行；避开连刷的ERP附件/MCP/API
登记/设备登记件。施工中抓到真坑两处当场修：unchanged 分支
持锁内派生视图普通锁死锁（改 RLock）、页表单行误插通话页
函数（搬回引擎页）。

做了什么：app.py 1,388,034B sha256 0e2b3553… +
state_store.py 28,468B 5a58edf6…（不新增文件、发布清单仍
65件）：提名至多8件、目标4名合格，专长闭集 imagination/
creativity/judgment_ability/general，独立性闭集
independent_no_conflict/conflict_declared；主席/六弟/掌舵人/
Gemini（含别名）具名 blind_reviewer_excluded_seat_named
拒绝，坏专长/独立性/动作具名，同名同值 unchanged、同名异值
具名、撤回未知具名。视图派生 nominations_insufficient_named/
nominations_ready_pending_consent_named/
blind_nominations_invalid_named，合格只计独立无冲突 distinct、
冲突已声明照实登记不计目标、by_expertise 闭合，篡改/排除席位
混入具名计数 None 不编就绪，consent_obtained/appointed/
nomination_is_appointment/blind_reviewers_named/
budget_presented/run_ready/trial_run 恒 False。落盘状态店新段
blind_reviewer_nominations 白名单校验0600写失败回滚，联系方式
永不登记。引擎页提名表+登记/逐件撤回表单，payload
trial.blind_reviewer_nominations 与预览状态同口径，端点
POST /cockpit/engines/blind-reviewers 管理员专属、审计只记
动作与结果不记提名人。

亲跑实数：基线先亲跑 2781/2781；施工后 verify.py
1,019,465B 98256a0f… **2790/2790 exit=0**（2781→2790，
新增9项：登录墙/排除席位具名/不足 unchanged/冲突不计目标/
端点审计不记名/篡改具名/页表单计数/API闭合/撤回清理），
登记后复跑见下。本地实起 PORT=9435：health200 sellable=0、
login200、未登录提名端点401。

边界：本地样本未部署，提名齐不等于本人同意/任命/盲评人已
命名定版/预算已呈/试行已跑/上线，run_ready 恒 False，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，真数0/118未翻。

## 三能力试行预算方案登记（2026-12-29，骨架缺口6）

判定：预算上限（48轮/384次/576000令牌/2.4小时）此前只有
硬编码、方案无处落，呈掌舵人/批准/花费混谈。本件只补本地
样本方案登记，不呈报、不批准、不花费、不跑试行。

做了什么：app.py 1,397,182B sha256 260f379f… +
state_store.py 29,947B bf69234b…（不新增文件、发布清单仍
65件）：TRIAL_BUDGET_PROPOSAL 单方案登记/撤回，轮次/调用/
令牌整数、小时一位小数，任一超上限具名
trial_budget_over_cap_named 带 over_fields 与上限，坏值/零/
坏动作具名拒绝，同值 unchanged 不滚 revisions、改值
revisions 照实增。视图三态 named_empty_no_budget_proposal/
proposal_within_cap_pending_presentation_named/
trial_budget_invalid_named，余量逐项派生与上限闭合，篡改行
（带 approved/超上限/布尔冒充）具名计数 None 不编余量，
budget_presented/budget_approved/proposal_is_presentation/
proposal_is_approval/run_ready/trial_run 恒 False、spent 恒0。
落盘状态店新段 trial_budget_proposal 白名单校验0600写失败
回滚。payload trial.budget_proposal、预览
budget_proposal_state、引擎页预算方案区+登记/撤回表单同
口径，端点 POST /cockpit/engines/trial-budget 管理员专属、
审计只记动作与结果。

亲跑实数：基线先亲跑 2790/2790；施工后 verify.py
1,024,383B 856f5c43… **2798/2798 exit=0**（2790→2798，
新增8项：登录墙/空坏值超上限具名/登记余量 unchanged/
端点改版审计/篡改具名/页表单计数/API闭合/撤回清理），
登记后复跑见下。本地实起 PORT=9437：health200 sellable=0、
login200、未登录预算端点401。

边界：本地样本未部署，登记不等于已呈掌舵人/批准/花费/
试行已跑/上线，run_ready 恒 False，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 本人时区偏好+顶栏本人时钟（2026-12-29，骨架缺口6）

判定：天气城市已本人落盘，顶栏时区却只有预览参数、页写死
上海读数，本人时区无处落，时钟槽只能看上海/UTC。本件只补
本地样本本人时区设置与本人时钟读数，不猜 IP/设备时区、
不定位、不部署。

做了什么：app.py 1,403,397B sha256 46c5d139… +
state_store.py 30,042B 373d2be9…（不新增文件、发布清单仍
65件）：user_settings 新增 timezone 本人隔离，闭集照顶栏
八区（UTC/上海/东京/伦敦/柏林/纽约/洛杉矶/悉尼），未设
named_empty_no_user_set_timezone 具名空不猜，坏区具名
unknown_timezone、坏动作具名，同值 unchanged、清除
cleared/unchanged_not_set，篡改行 timezone_invalid_named
不编读数；落盘主人哈希（state_store 白名单校验、0600、
写失败回滚），原始 user_id 不落盘。own_timezone_view 带
本人 clock_reading（本地系统钟具名时区），顶栏 payload/页
与设置 payload（general+own_timezone）/页同口径，端点
POST /cockpit/skeleton/topbar/timezone 管理员专属、审计
只记状态不记时区名。隐私导出紧凑 timezone_own，本地删除
清本人时区。timezone_guessed/ip_timezone_guessed/
device_timezone_read/precise_location_requested/
preference_is_location 恒 False。

亲跑实数：基线先亲跑 2798/2798；施工后 verify.py
1,028,813B 50b5492d… **2810/2810 exit=0**（2798→2810，
新增12项：具名空坏值/本人设置时钟/unchanged篡改具名/
导出本人/落盘重启/登录墙/端点设置/顶栏页/设置页/端点
清除/审计只记状态/删除本人），登记后复跑见下。本地实起
PORT=9439：health200 sellable=0、login200、未登录时区
端点401。

边界：本地样本未部署，设时区不等于定位/上线，生产六闸
仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 本人无障碍偏好（2026-12-29，骨架缺口6）

判定：无障碍契约有地标/焦点/减动效/高对比/播报区、皮肤
预览可试，本人偏好却无处落，刷新/换设备回默认。本件只补
本地样本本人设置登记，不读设备/系统偏好、不部署。

做了什么：app.py 1,410,523B sha256 d20d8f9a… +
state_store.py 31,299B ba00f965…（不新增文件、发布清单
仍65件）：ACCESSIBILITY_OPTIONS 五项闭集（text_scale
100/112/125/150、contrast normal/high、motion
full/reduced、announcements polite/assertive/off、
focus_highlight standard/enhanced），本人隔离、闭集外
字段/坏值具名拒绝、同值 unchanged、篡改
accessibility_invalid_named 不编计数，落盘 user_settings
主人哈希（state_store 白名单校验、0600、写失败回滚），
原始 user_id 不落盘。设置页无障碍卡+表单、settings
payload/API accessibility 同口径，端点
POST /cockpit/settings/accessibility 管理员专属、审计
只记非默认计数与结果。隐私导出紧凑 accessibility_own
只带非默认字段（中途导出包超8192 body闸两红，改紧凑段
修回、不放宽安全闸），本地删除清本人偏好。
device_settings_read/os_preference_read/skin_applied/
preference_is_skin/colour_alone_encoding 恒 False。

亲跑实数：基线先亲跑 2810/2810；施工后 verify.py
1,033,991B 67cfe63b… **2821/2821 exit=0**（2810→2821，
新增11项：默认坏值具名/本人设置/unchanged篡改具名/
导出本人/落盘重启/登录墙/端点设置/设置页/API闭合/
审计只记计数/清理恢复），登记后复跑见下。本地实起
PORT=9441：health200 sellable=0、login200、未登录
无障碍端点401。

边界：本地样本未部署，偏好登记不等于皮肤已生效/上线，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 教育计划区域前置派生（2026-12-29，骨架缺口6）

判定：教育计划此前原样回显、种类×区域任意配，教学格计划
冒充 pending_coverage，P0未采集/许可待签、UNICEF只内部、
覆盖表未建、国家EMIS为零不逐件具名，篡改行可自称已采集/
全球已覆盖。本件只补本地样本区域前置派生，不采集、不点亮
教学格、不开卖。

app.py 1,416,801B sha256 4a6bbde5…（不新增文件、发布清单
仍65件）：EDU_AREA_PREREQUISITES 四区照现况派生
（p0_indicator_faces 未采集许可待签、商业候选 World Bank+
UNESCO UIS、UNICEF internal_only；coverage_table 未建；
country_emis 为零；teaching_cells OFF_RESERVED 管理员同灰
lit=0）；education_plan_view 逐件派生 state/prerequisite_
state/候选与内部源/blockers，坏区/坏种类/禁止种类/种类
区域不配 education_plan_invalid_named 带 problems，
applied/collected/global_covered/deployed 恒 False、
lit_cells 恒0、unicef_commercial_use 恒 False，篡改行不能
自称已采集。submit 不配具名 education_kind_area_mismatch
带 allowed_areas（指标切片只 P0、覆盖草案不落教学格、缺口
审计可任意区但教学格派生预留具名）；education_plan_summary
计数闭合、预留/坏行计数、summary_is_coverage/collection
恒 False。预览带 plan_state/prerequisite_state/候选/内部源
并把区域卡点具名入 blockers，payload plans/plan_summary/
area_prerequisites/kind_areas 与教育页汇总行+区域前置列
同口径。

亲跑实数：基线先亲跑 2821/2821；施工后 verify.py
1,038,393B d9164d76… **2831/2831 exit=0**（2821→2831，
新增10项：种类区域不配两件/教学格预留具名/预览预留卡点/
P0前置派生/坏视图具名/区域前置具名/页汇总/API汇总闭合/
清理撤回），登记后复跑见下。

边界：本地样本未部署，派生齐不等于已采集/全球已覆盖/
教学格已点亮/开卖/上线，国家卡仍0、lit_cells=0，
生产六闸仍0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。


## 矩阵第三方AI参与者登记（2026-12-29，骨架缺口6）

判定：图纸要求第三方AI标明身份、受限、可审计、可移除，
知识库可见范围用户划定、Key用户层不进总线；此前只有契约
文字、无登记面，开通时谁以什么身份/什么范围进来无处核对。
本件只补本地样本元数据登记，不入群、不开通、不部署。

做了什么：app.py 1,428,526B a33d01c3… + state_store.py
33,643B 5b3c249c…（不新增文件、发布清单仍65件）：
MATRIX_PARTICIPANTS 至多20件，身份标签/厂商各≤40字，
圈闭集 vendor/user（平台圈是开关审核方不登记为参与者），
知识范围闭集 none_selected/user_selected_subset/public_only，
限制闭集 answer_only/read_only/no_tools；坏动作/坏标签/
坏厂商/坏圈/坏范围/坏限制具名拒绝，同值 unchanged、
同名异值具名 duplicate、移除未知具名、满额具名。
matrix_participants_view 派生 named_empty/
participants_registered_off_reserved_named/invalid 三态，
by_circle/by_knowledge_scope/by_restriction 计数闭合，
坏行/重复具名计数 None 不编，逐件 identity_labelled/
auditable/removable=True、joined/key_stored/key_in_bus=False，
joined_total 恒0、registration_is_joining/enabled 恒 False。
落盘状态店新段 matrix_participants 白名单校验0600写失败
回滚，Key/端点/凭证永不登记。矩阵页参与者表+登记/逐件
移除表单、payload participants 同口径，端点
POST /cockpit/matrix/participants 管理员专属、审计只记
动作与结果不记标签/厂商；open/invite/messages 仍403
OFF_RESERVED 管理员同灰。

亲跑实数：基线先亲跑 2831/2831；施工后 verify.py
1,044,342B 1d68ee12… **2841/2841 exit=0**（2831→2841，
新增10项：具名空坏值/登记 unchanged 重复/登录墙/端点审计
不记标签/页表单计数/API闭合/篡改具名/落盘重启/邀请仍
OFF_RESERVED/移除清理）。本地实起 PORT=9445：health200
sellable=0、login200、未登录参与者端点401。

边界：本地样本未部署，登记不等于入群/开通/上线，
OFF_RESERVED 管理员同灰、价格保留掌舵人，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## ERP工单模板（2026-12-29）

判定：克隆只能复制某一件现存工单，常用工单结构（部门/
优先级/档位/实时分级/负责人/标签/子任务清单）无处存成
模板反复拟单，源单撤回后结构全丢。本件只补本地样本模板
保存/删除/应用拟草稿，不自动建单、不提醒、不执行。

做了什么：app.py 1,447,540B sha256 fd7be413… +
state_store.py 37,465B df128dcc…（不新增文件、发布清单
仍65件）：模板至多20件、名≤40字唯一，字段照工单闭集
校验（部门/优先级/档位/实时分级/负责人/标签≤3闭集/
子任务≤20项），坏值具名拒绝；save 可照字段存或填
ticket_id 照现存单结构存（源单坏字段具名
erp_template_source_invalid），同值 unchanged、异值
原地更新 revisions 照实增、uses 保留；delete 未知具名。
apply 只拟 draft（负责人/标签/子任务照模板、清单全未
完成、source_template 留痕），标题必填≤200字、重名
具名拒绝，uses 先落盘后拟单、写失败回滚不拟单。
erp_templates_view 三态 named_empty/templates_saved_
named/invalid 计数闭合、by_department 闭合、篡改具名
计数 None 不编，template_is_execution/auto_create/
reminder_wired 恒 False。落盘状态店新段 erp_templates
白名单校验0600写失败回滚，期限/备注/附件/依赖不入
模板。ERP 页模板表+保存/应用/删除表单、payload
templates 同口径，端点 POST /cockpit/erp/templates
管理员专属、审计只记动作与结果不记模板名/标题。

亲跑实数：基线先亲跑 2841/2841；施工后 verify.py
1,050,944B 85fe4315… **2853/2853 exit=0**（2841→2853，
新增12项：具名空坏值/保存 unchanged 更新/应用拟草稿
uses/照单存模板/登录墙/端点审计不记名/页表单计数/API
闭合/篡改具名/落盘重启/满额具名/删除清理）。本地实起
PORT=9447：health200 sellable=0、login200、未登录模板
端点无 Origin 403（verify 内带 Origin 登录墙401）。

边界：本地样本未部署，模板/应用不等于确认/执行/提醒/
上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 两内部群群公告（2026-12-29，骨架验收缺口6）

判定：置顶/投票/定时都有，但常驻群公告无处落、无到期，
过期公告会一直冒充现行。本件只补本地样本公告登记/
清除/到期派生，不实时、不部署，公告不等于裁定。

做了什么：app.py 1,461,500B sha256 4cc3434a…（不新增
文件、发布清单仍65件）：群消息店落盘 v7→v8 新增
announcements（每群至多一件、文≤500字、ttl 闭集
0/1/7/30天，空/超长/坏 ttl/未知群/非成员具名拒绝，
同文同 ttl 未过期 unchanged、替换 revisions 照实增；
旧 v1–v7 文件兼容读、坏件具名 corrupt、0600 原子
落盘写失败回滚）。视图三态 named_empty_no_
announcement/announcement_active/announcement_
expired_named，过期具名且正文不显（陈旧公告不冒充
现行）、set_by/时刻照实留，announcement_is_
decision/realtime 恒 False；清除只认设置人或掌舵人、
他人具名 announcement_not_setter_named、空清
unchanged。groups_payload 逐群 announcement + scope
同口径，群页公告行+设置/清除表单，端点
POST /cockpit/groups/<id>/announcement 管理员专属、
动作闭集 set/clear、审计只记群/动作/结果不记正文。
隐私导出紧凑 announcements_own_total 不带正文
（导出包超8192 body闸两红，改紧凑段修回、不放宽
安全闸），本地删除 purge 带 announcements_removed。

亲跑实数：基线先亲跑 2853/2853；施工后 verify.py
1,056,494B dfb79693… **2863/2863 exit=0**（2853→2863，
新增10项：登录墙/设置 unchanged/具名拒绝/替换
revisions/端点审计不记正文/页表单/API同口径/导出
计数不带正文/落盘v8+v7兼容+坏行具名+过期具名+
purge/清理清除；旧 v7 版本断言五处同步改 v8）。
本地实起 PORT=9449：health200 sellable=0、login200、
未登录公告端点401。

边界：本地样本未部署，公告不等于裁定/执行/实时/
上线，掌舵人终裁不变，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 对话答案收藏保留（2026-12-29）

判定：已完成答案确认即清、未确认7天过期清，有用答案
只能逐件抄出或导出，无本人收藏保留。本件只补本地样本
本人显式收藏，不接引擎、不编答案。

做了什么：skeleton_input.py 103,887B c57d115f…，
QUEUE_MAX_BOOKMARKED_PER_OWNER=20，set_bookmark_completed
动作闭集 bookmark/unbookmark，他人具名 dialogue_not_found
不泄存在、坏动作/非已完成具名拒绝、同态 unchanged、
满额具名 dialogue_bookmark_limit_reached；收藏行
answer_bookmarked_at 落盘（旧行无字段兼容、坏值/非
completed 带收藏具名 corrupt、0600 写失败回滚），TTL
sweep 跳过收藏行、收藏中 ack 具名
dialogue_answer_bookmarked_named 拦截，取消收藏恢复
7天过期。list_own 逐件 answer_bookmarked/retention_state
（bookmarked_retained_named/expires_named）、收藏行
expires/seconds_left 为 None 不编倒计时，bookmarked_own_
total/上限/具名空，status 同口径计数，
bookmark_is_engine 恒 False。app.py 1,463,319B 9d917422…
输入页逐件收藏/取消表单+已收藏计数行，payload
bookmark_path/scope 同口径，端点
POST /cockpit/skeleton/input-bookmark 管理员专属、审计
只记动作与结果不记答案正文；隐私导出 completed_items
带收藏字段不带答案正文。

亲跑实数：基线先亲跑 2863/2863；施工后 verify.py
1,064,126B 0caad378… **2874/2874 exit=0**（2863→2874，
新增11项：他人坏动作待处理具名/登录墙/端点审计不记
答案/unchanged+ack拦截/页表单计数/API闭合/收藏过TTL
保留/取消恢复过期/上限具名/落盘0600重读/清理）。
本地实起 PORT=9451：health200 sellable=0、login200、
未登录收藏端点403（verify 内带 Origin 登录墙401/403）。

边界：本地样本未部署，收藏保留不等于引擎已接线/上线，
保留为本人显式有界20件、非静默无限保留，生产六闸仍
0/6、deploy_allowed 恒 False，sellable=0、
charging=false、purchasable=false、price=null，
真数0/118未翻。

## 万物接口场景规则登记（2026-12-29）

判定：端点此前只有单件命令预览，多手脚联动场景无处
落、不可逆步骤确认无处具名，端点撤销/核验过期/降权后
旧场景仍冒充可用。本件只补本地样本场景元数据登记与
受阻派生，不接通、不执行、不自动化。

做了什么：app.py 1,478,224B 255b5a14…（不新增文件、
发布清单仍65件）：场景至多20件、名≤40字唯一，触发
闭集 manual/scheduled/event，步骤1–8件（端点/动作
≤80字/可逆布尔）；登记时端点未知/已撤销/范围不足
（可逆须 act_reversible、不可逆须 act_irreversible）
逐件具名拒绝，坏触发/空步骤/超步/坏步骤具名，同值
unchanged、同名异值具名 duplicate、移除未知具名、满额
具名。thing_scenes_view 逐件派生
scene_ready_pending_connection_named/scene_blocked_named
（端点缺失/撤销/核验过期坏窗/降权范围不足逐步骤具名
blockers）、不可逆 confirmation_required 派生，计数
ready+blocked/by_trigger/steps 闭合，坏行/重名
thing_scenes_invalid_named 计数 None 不编，
executed_total 恒0、automation_wired/
registration_is_execution/connected 恒 False，篡改行
不能自称已执行。落盘状态店新段 thing_scenes
（state_store.py 40,209B 56b4fad3…白名单校验0600写
失败回滚，钥匙/端点地址永不入场景段）。万物页场景表+
登记/移除表单、payload scenes 同口径，端点
POST /cockpit/things/scenes 管理员专属、审计只记动作与
结果不记场景名。

亲跑实数：基线先亲跑 2874/2874；施工后 verify.py
1,071,645B aa5bb2a9… **2884/2884 exit=0**（2874→2884，
新增10项：具名空坏值/登记 unchanged 重复/登录墙/端点
审计不记名/页表单计数/API闭合/不可逆确认具名/撤销后
受阻+篡改具名/落盘重启/移除清理）。
本地实起 PORT=9453：health200 sellable=0、login200、
未登录场景端点401。

边界：本地样本未部署，场景登记不等于已接通/已执行/
定时事件自动化已接/上线，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 本人右栏逐格自选图（2026-12-29）

骨架验收具名真缺口：右栏六格此前只有固定形状推荐与按
线图类一份偏好，用户逐格想换十二图中的哪件无处落，档位
锁格与已解锁格也无法逐格核对。本件在既有右栏面补本人
逐格自选：六格 knowledge_nodes/knowledge_links/
growth_trend/group_activity/task_completion/market ×
十二图闭集，推荐图由形状派生（network/sankey/line/
calendar_heatmap/funnel/candlestick），动作 set/reset，
未知格/未知图/坏动作具名拒绝，同态 unchanged。判定照
会话档位、管理员超集六格全开，free 解锁2格、entry3、
medium5、advanced6；锁格自选具名
right_rail_slot_tier_locked_named 不解锁，降档后旧选择
保留具名 tier_locked_grey、activatable=False 不静默删，
重置锁格旧选择允许清理。计数 customized+default=6、
unlocked+locked=6、deviating/locked_customized 闭合，
篡改 right_rail_slots_invalid_named 计数 None 不编；
逐格 value/source 具名空、fresh=False、verdict 待补，
layout_is_permission/design_attached/
production_source_connected/value_invented/trading/
custody/key_stored 恒 False，judge=membership、
bus_role=verify_only_can_use。落盘主人哈希
right_rail_slots（state_store.py 41,651B 291235df…白名单
六格×十二图校验、0600、写失败回滚），快照不露原始
user_id，隐私导出只带本人自选映射、删本人设置同清。
右栏页逐格表+自选/重置表单、payload own_slots 同口径，
端点 POST /cockpit/skeleton/right-rail/slots 会话判定、
审计只记动作与结果。施工中导出包复验两红定位为包超
8192 字段闸，导出段改紧凑条件映射未放宽安全闸后全绿。

亲跑实数：基线先亲跑 2884/2884 exit=0；施工后 app.py
1,488,607B 92ef7689…、verify.py 1,078,283B 7deb9a8a…
**2895/2895 exit=0**（2884→2895，新增11项：具名空坏值
锁格/自选 unchanged 偏离/登录墙/端点审计/逐主人隔离/
降档锁格旧选择具名/篡改具名/页表单计数/API闭合/落盘
重启/导出清理）。本地实起 PORT=9454：health200
sellable=0、login200、未登录逐格端点401。发布清单仍
65 py，无新文件。

边界：本地样本未部署，逐格自选不等于权限已开/设计已
接入/生产数据源已接/数值已供，生产六闸仍0/6、
deploy_allowed 恒 False，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。

## 本人最近访问面（2026-12-29）

骨架验收具名真缺口：钉面管已知的面、搜索管找面，刚去过
的面此前无处回看，只能翻六大类。本件在既有左栏面补本人
最近访问：访问34面页面自动记（只认页面路径、查询串永不
入账），至多12件去重置顶、同面300秒内重访 unchanged
不写盘、时钟倒退钳位保新到旧序，未知面/坏动作具名拒绝；
预留面照实标 reserved_grey_named 不激活，视图
named_empty/recent_faces_ready/invalid 三态、by_class
计数闭合篡改具名计数 None 不编，history_is_activation/
reserved_openable/query_stored 恒 False。落盘主人哈希
recent_faces（state_store.py 43,474B daacfb19…白名单
面id+时刻校验、0600、写失败回滚），原始 user_id 不落盘；
隐私导出包不带访问历史（亲测包8199>8192字段闸，撤段
不放宽安全闸，本人左栏可见可清），删本人设置同清带
recent_faces_removed。左栏页最近访问行+清除表单、payload
recent_faces 同口径，端点
POST /cockpit/skeleton/left-rail/recent 管理员专属、
审计只记动作与结果。施工中抓到真坑两处当场修：状态店
第二道白名单漏 recent_faces、未来行致自动记账序倒置。

亲跑实数：基线先亲跑 2895/2895 exit=0；施工后 app.py
1,496,726B c6084983…、verify.py 1,082,887B dcebd151…
**2907/2907 exit=0**（2895→2907，新增12项：登录墙/
端点审计/刷新窗 unchanged 坏值/预留标灰去重置顶/本人
隔离/篡改具名/上限12最旧掉/页表单/API闭合/真访问自动
记不存查询/导出不带+删除清本人/清理清除；中途导出包
复验两红定位包8199超8192字段闸，撤历史段修回）。
本地实起 PORT=9455：health200 sellable=0、login200、
未登录最近访问端点403（verify 内带 Origin 登录墙401）。
发布清单仍65 py，无新文件。

边界：本地样本未部署，最近访问不等于权限已开/预留面
开通/上线，生产六闸仍0/6、deploy_allowed 恒 False，
sellable=0、charging=false、purchasable=false、
price=null，真数0/118未翻。

## 传统方式 + AI客服（2026-12-29 掌舵人定版，本地样本）

正本 `mesh/design/traditional-plus-ai-customer-service-20261229.md`、
Wiki摘要 `mesh/design/traditional-plus-ai-customer-service-wiki-summary-20261229.md`
（commit 0a11aedf5，入口更新 93af8527f/56b8e9746），图纸
COCKPIT-BLUEPRINT.md 同节。接现有 safety 面，不新增第35面。

- 文章解决常规问题，AI少处理：用户先看问题文章自助解决，
  只有处理不了的才由AI核实实际状态并处理例外，
  不让AI包揽全部客服（ai_not_all_support=True，
  ai_handles=verify_actual_state_and_exceptions_only）。
- 问题区按栏目分类：左栏六大类（浏览/收藏记忆/数据工具/
  扩展商店/团队账号/设置显示），最后加面板使用问题、
  支付问题两专栏；栏目下按具体面归问题，从某栏目进入
  直达该栏目问题区（entry_scope=category/category_face），
  保留跨栏目搜索。文章14件闭合：浏览1/收藏记忆1/数据工具2/
  扩展商店1/团队账号3/设置显示0/面板使用2/支付4。
  支付文章优先：扣款异常/重复扣款、退款申请、购买未开、
  等级选择；扣款异常直达AI核实，退款人工批准。
- 已解决/没解决：没解决转AI交接包带已看文章、卡点步、
  当前面、会员等级/账号状态，用户免重复
  （user_repeat_required=False）。
- 紧急直达AI：账号安全/资金异常/申诉保留直达入口，
  文章不挡路；AI标明身份只分诊引导查状态备料，
  涉钱/退款/处罚/不可逆人工批准，申诉永开。
- 问题区没有此问题闭环：无此问题→新增待完善问题→
  AI核实实际状态与解决办法→整理文章候选→审核后发布到
  对应栏目/具体面；未经核实的用户说法不直接当答案
  （user_claim_is_answer=False、verified=False、
  auto_published=False），候选必须先归栏目/具体面，
  栏目面不配具名拒绝。
- 三入口同一问题区：左栏最底部固定「帮助与客服」主入口；
  每栏目/面板右上角小问号直达对应问题区，支付页直达
  支付问题；总设置备用入口看反馈记录/处理进度/申诉记录。
- 计数：文章已解决/没解决/直达AI/转AI总数、文章解决率、
  转AI率、候选待完善数，空率具名空不编数。
- 事件只存有界元数据（至多200），不存用户标识/邮箱/
  问题正文/钥匙/支付/AI回复；审计只记动作结果，
  候选标题不入审计；落盘0600、写失败回滚、篡改具名无效。

verify 基线2907/2907 → 施工后2921/2921 exit0（亲跑）。
本地起服务 PORT=9461：health200 sellable=0、login200、
未登录客服POST 403。
边界：本地样本未部署、AI引擎未接线，不冒充真客服上线；
生产六闸0/6，sellable=0、charging=false、
purchasable=false、price=null，真数0/118未翻。
