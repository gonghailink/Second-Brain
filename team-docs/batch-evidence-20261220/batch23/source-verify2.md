# 官方源外核第二波（2026-12-20 五线二十三批第2线）

范围：吸收施工序（batch19/absorption-build-order.md）**第二波开关生态权限 13 件**逐件外核官方源——台账标题/日期此前未逐条外核，本线补核。核法：官方页直读或官方域检索摘要对题；核不到的标待补，不冒充。许可口径：13 件全为厂商专有产品/公告，**只收形态不抄码**；F-048 所涉 MCP/AGENTS.md/Agent Skills/Agent Plugins 为开放标准，可按标准实现。

## 逐件判定

| 件 | 官方源 | 核实结果 | 判定 |
|---|---|---|---|
| F-040 人工门/限额 | grok.com/product/bot/changelog（Dec 9, 2026 条） | Hidden Bots、Do Not Call 名单（Bot 拒拨并告知）、自动批准购买限额内等与台账对平；官方 changelog 现行页直读命中 Do Not Call 条文 | 过 |
| F-048 互操作标准 | interoperable-context.org/letter（2026-12-07） | 四家（OpenAI/微软/英伟达/Notion）联合信、多家二手报道同日对平：已有标准采纳扩展（MCP/AGENTS.md/Agent Skills/Agent Plugins）、无则共建；对话历史/记忆/个性化可留平台内。**官方信原文未直读**（检索未回官方页正文），以三家独立报道交叉为准 | 过（原文直读待补） |
| F-057 矩阵常设指令 | grok.com/product/bot/changelog（Dec 10 条，Desktop 1.10.2） | 常设指令条文直读命中：报什么/跳什么/频率/语气；Team Bot 分享组织内团队同批 | 过 |
| F-061 连接器目录 | blog.google Gemini connected apps（Dec 10, 2026） | 官方文：已上线 70+ 连接应用，新增 Any.do/ReadAI/GoDaddy/Hublocal/Realtor.com/Calm/Cost Plus Drugs 七个，与台账对平（Apple Health 将进一节摘要未见，标待补） | 过（Apple Health 节待补） |
| F-069 MCP 直连目录卡 | blog.google Gemini agent for business expands globally | 官方文对平：进 Workspace 含 Gmail AI Inbox、直连 Jira/Microsoft 365/Salesforce/ServiceNow/Slack、BigQuery/业务应用/其他云不搬文件、Databricks/Snowflake 自然语言查询预览、Knowledge Catalog 预览默认开。官方数字（近 4 倍准确等）为厂商口径，不作定论 | 过 |
| F-070 最小权限分档 | blog.google Google AI Ultra eligible coding agents（Dec 09, 2026） | 官方文对平：试点至 2027-01-09、Amp/fx/Hermes Agent/omp/OpenClaw/OpenCode/Pi、连接仅授 inference-only，不授 Gmail/Drive/Chat/API 密钥。台账「官方明示非官方」有误：官方明示为 officially supported、与 Antigravity 分开，未列名插件才违规——**台账此点须更正** | 过（台账一处更正） |
| F-088 矩阵技能库 | grok.com/product/bot/changelog（Dec 14 条） | 官方 release notes 对平：聊天内建并发布网页应用（Publish 卡/App secrets 卡/Library Apps 区）、Outlook 新邮件触发例程、OneNote 连接器 | 过 |
| F-090 厂商连接器 | grok.com/news/grok-bot-small-business-connectors（2 Dec 2026） | 官方文直达：会计/销售/店铺/增长四域连接器（QuickBooks/Gusto、GoHighLevel/HubSpot/Zoho/WhatsApp Business/Jobber、Shopify、Search Console/Analytics/Ads/TikTok Business），台账概括对平 | 过 |
| F-099 默认关分档 | blog.google ai-products-controls（Dec 16, 2026） | 官方文直读对平：依与 FTC 协议，未来数月全球 K-12 管理员可选无 AI Overviews/AI Mode/Lens 的 Search、家长经 Family Link 同设、Guided Learning in Search 试点、Gemini 对学校默认关闭 | 过 |
| F-107 OAuth 断开/白名单 | grok.com/product/bot/changelog（Dec 16 条，Desktop 1.12.1+） | 官方页直读对平：OAuth/SSO 连接器 Disconnect+Confirm disconnect、secrets 卡生成值、Enterprise 本地连接器模式/localhost allowlist/远程触发组织托管 | 过 |
| F-117 技能回滚/频道批准 | grok.com/product/bot/changelog（Dec 18 条，Desktop 1.13.1+） | 官方页直读对平：回复朗读、技能带文件夹可 Roll back、Teams 频道例程须 team owner/admin 批准听全频道、Slack 工作区访问开关 | 过 |
| F-122 插件观测 | developers.openai.com/plugins/deploy/analytics | 官方文档直读对平 Plugin Analytics：安装/周活/留存、逐 MCP 工具调用/成功错误率/延迟（avg/P50/P95/P99）、技能调用、激活漏斗。**WebMCP 扩展与托管 MCP 扫描免重发 ZIP 两点在本页未见**，台账注为社区公告口径，未外核 | 过（WebMCP/扫描两点待补） |
| F-123 权限审计留痕 | grok.com/news/salesforce-in-grok-bot（18 Dec 2026） | 官方文直读对平：beta、经 Salesforce 自有 MCP 服务器实时记录不复制组织数据、三形权限（个人/共享频道各自账号/管理员批准共享登录）、Enterprise Auto-review+Action Recording 逐工具调用留痕、37 个预置销售技能、Bot Manager 审新技能 | 过 |

## 汇总与对施工的影响

- 13 件：**过 13**（其中 3 件带待补尾巴：F-048 原文直读、F-061 Apple Health 节、F-122 WebMCP/扫描两点）；无一件核不过降备查。
- 台账更正 1 处：F-070「官方明示非官方」与官方文相反——试点为官方支持、仅未列名插件违规。吸收形态不变（最小权限 inference-only 分档照收），登记时按更正后口径。
- 形态吸收边界重申：Grok/Google/OpenAI 产品形态只借鉴（人工门限额、常设指令、连接器目录、默认关、OAuth 断开、白名单、技能回滚、插件观测、权限审计），不抄码、不接其账号体系；F-048 四标准为开放标准，可直接按标准对齐我方技能/插件/MCP 面。
- 官方数字（70+ 应用、近 4 倍准确、37 技能等）全为厂商口径带标签，不作我方定论。
- 待补尾巴处置：F-048 原文、F-061 Apple Health、F-122 两点在对应器官施工线开工时顺手补核，不单独排批。
