# 官方源外核第四波 · 语义语音驾驶舱 11 件（2026-12-20 五线二十四批第2线）

范围：吸收施工序（batch19/absorption-build-order.md）**第四波语义语音驾驶舱 11 件**逐件外核官方源——判定标题此前未逐条外核，本线补核。核法：官方站/官方模型卡一手页优先（检索摘要对题），厂商数字带「官方口径」标签不作定论；核不到标待补，不冒充。许可口径：11 件全为厂商专有产品/模型/公告，**只收形态不抄码**；F-127 所涉 Apache Ossie 为开放标准，可按标准对齐导入导出。
结果：**过 9、部分过 2（F-003 官方直读未得、F-113 Free/Go 版未核）**，合计 11 对平；台账更正 1 处（F-071）。

| 件 | 官方源（核对日 2026-12-20） | 核实要点 / 处置 | 判定 |
|---|---|---|---|
| F-003 引用核验 | 台账 deepmind.google/blog/ 仅索引；官方正文直读未得，镜像 gtcode.com 转载官方文（2026-12-01）+三家二手同题交叉 | Dataset Curator 跨 PDF/图表/补充材料抽数并链回原文出处、Citation Checker 两层核（参考文献对 Crossref/OpenAlex 存在性核 + 全文主张蕴含核）、Paper Finder 同插件，均多源对平；融「抽取带出处链+引用两层核」形态。官方页直读待补，数字（F1 0.65 等官方口径）不入判定 | 部分过 |
| F-036 双层编排 | https://blogs.nvidia.com/blog/perplexity-computer-accelerated-computing-productivity/ （2026-12-08） | 官方证实：云端 Dynamo/FlashInfer/CuTeDSL + 本机 Portable Computer（DGX Spark/RTX Spark）双层、Nemotron 3.5 Super VL/3 Ultra 多模型编排、3.5 Bolt 本机编排+3.5 ASR、OpenShell 沙箱策略治理（与 F-015 同源）；融云端+本机双层编排形态，供应线盯新模型登记 | 过 |
| F-045 转录分离 | https://deepmind.google/models/gemini-audio/ai-transcription/ ；模型卡 https://deepmind.google/models/model-cards/gemini-transcribe-1/ （2026-12-10） | 官方对平：Transcribe Live 1 实时流式/8kHz 电话/88 语言/亚秒延迟；Transcribe 1 批处理最长 8 小时/93 语言/词级时间戳/15 分钟内最多 8 说话人分离；自定义术语最多 1,000 个。融实时+批处理双轨转录形态，真接入走总线登记 | 过 |
| F-071 分解 grounding | https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/ | 官方对平：Gemini 4 推理向全部 Google AI 订阅者、NotebookBench 偏好近 9/10、幻觉 -93%、无益标记 -33%、至 600 来源分解查询、答案快 13%/复杂快逾 33%、Decisions API 路由将至（首答快至 40% 官方内测口径）；断线后台续跑/关联网只 grounding 台账点摘要未逐字命中，形态照收、施工时补核。**台账更正**：+21% 官方原文为引用频率 +21%（准确率仅称改善无数字），台账「准确率与频率 +21%」须改 | 过（台账一处更正） |
| F-075 驾驶舱主动面 | https://blog.google/innovation-and-ai/products/gemini-app/new-gemini-agent/ | 官方对平：单一连续对话、首批美/加/澳/韩、跨 Android/iOS/网页/macOS/Windows 免费滚动、晨间 rundown 汇总优先/日程冲突/收件箱日历、后台网页工作跑 Agent Compute Engine 硬件隔离 VM、历史与连接应用独立隐私控制；融晨包+隔离后台+隐私分控形态 | 过 |
| F-076 活动管理器 | https://blog.google/innovation-and-ai/products/gemini-app/new-gemini-live-agent/ | 官方对平：Gemini 4 Live 驱动、Android/iOS 全球免费 70+ 语言、通话并行多请求、挂断后继续跨连接应用与网页并通知、活动管理器实时逐步进度；融并行+挂断续跑+进度透明形态，与我方状态透明同向 | 过 |
| F-085 行业去标识聚合 | https://blog.google/innovation-and-ai/technology/ai/ai-economy-atlas-december-2026/ （2026-12-15） | 官方对平：ATLAS 2.0 以 60M 去标识交互（Gemini app/搜索 AI Mode/Gemini API）分析工作任务/家庭/地方经济，151 国、1,500+ 次国家地区；融去标识聚合方法对照我方行业聚合（最小群 50/同意默认关口径不变，不因厂商规模降格） | 过 |
| F-096 全双工语音 | https://deepmind.google/models/gemini-audio/live-dialogue/ ；模型卡 gemini-live-1 / gemini-live-duplex-1（2026-12-16） | 官方对平：Live 1 生产级 70+ 语言/2,000+ 声音/工具调用叙述；Duplex 1 全双工同时看听说、主动插话（barge-in）与实时反应，**状态为实验模型、英文优化为主**，台账未标实验态、施工引用须带此标签；融全双工形态，生产选型以 Live 1 档为准 | 过 |
| F-113 全双工视频 | https://openai.com/index/introducing-gpt-live-1-2/ （2026-12-18） | 官方对平：同时听/说/看、实时视频+手机屏幕分享、Plus/Pro/Business/Enterprise 默认语音并进 API、相机仅用户开启时活动；台账「Free/Go 用 Quip 版」官方摘要未见，标待补不引用。融全双工+屏幕分享形态，与 F-096 同面只融最强、另一作对照 | 部分过 |
| F-115 组件原语 | https://openai.com/index/how-we-built-intelligent-ui/ | 官方对平：模型以 Markdown+JavaScript+JSX 低层原语组件（box/text 等）现搭回答界面、服务端编译器+客户端运行时+平台原生渲染、偏离标准处限于安全/延迟；融驾驶舱组件材料形态，组件集自建不抄其原语表 | 过 |
| F-127 自动本体 | https://developer.nvidia.com/topics/ai/agent-knowledge-foundation | 官方对平：Auto-Ontology 由企业数据自动生成本体（业务定义/关系/已验证连接）、专家测试修订认证、grounded 问答并评估准确率与 token 效率、BIRD-Interact dev 同模型 +10 分（官方口径）、Apache Ossie 开放标准导入导出；融自动本体+专家认证+目录卡形态，Ossie 可按标准对齐 | 过 |

## 汇总与对施工的影响
- 11 件：**过 9、部分过 2**；无一件核不过降备查。部分过尾巴：F-003 官方正文直读、F-113 Free/Go 版、F-071 断线续跑/只 grounding 逐字核——对应器官施工线开工时顺手补，不单独排批。
- 台账更正 1 处：F-071 引用 +21% 只属频率，准确率无官方数字；登记时按更正口径。F-096 Duplex 1 实验态/英文优化标签须随引用携带。
- 形态吸收边界：Google/OpenAI/NVIDIA 产品形态只借鉴（引用两层核、双层编排、双轨转录、分解 grounding、晨包主动面、活动管理器、去标识聚合、全双工语音/视频、组件原语、自动本体），不抄码、不接其账号体系；真模型/API 接入一律走 gw 总线登记，语音/转录选型与费用属供应线+保留域另裁。
- 官方数字（幻觉 -93%、60M 交互、+10 分、2,000+ 声音等）全带官方口径标签，不作我方定论；语义真语料未到前 F-003/F-071/F-127 只做形态样机，盲测待补不编数（承施工序第四波依赖）。
判定：过（11 件全核、9 过 2 部分诚实分账）。待补：F-003 直读、F-113 Free/Go、F-071 两点逐字核；第五波端侧 7 件外核续排。
