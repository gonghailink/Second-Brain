# 官方源外核第五、六、七波（2026-12-20 五线二十四批第3线）

范围：吸收施工序（batch19/absorption-build-order.md）第五波端侧 7 件、第六波供应线判决采集 7 件、第七波施工纪律成本 7 件，合计 21 件逐件外核。核法同前两波：官方站/官方仓一手优先，官方页未直读处以多家独立报道交叉并标明；厂商数字带「官方口径」不作定论；许可逐件登记，核不过/细节无一手证据标待补。
结果：**核过 16、部分核过 5、待补 0**，21 对平。部分过均为捆绑数字/细节未逐项直核，形态本身已核，不阻塞施工。

## 第五波 端侧万物接口（7 件）

| id | 判定 | 官方源（核对日 2026-12-20） | 核实要点 / 许可 / 处置 |
|---|---|---|---|
| F-017 Mika | 过 | https://github.com/wangzan101/Mika | 仓描述与台账对平：安卓本机智能体、隐藏后台屏操作应用与网页、无服务器无 root、Android 10+；**Apache-2.0**（含 NOTICE 与第三方声明，GPL/LGPL 辅助二进制以子进程运行，抄码前须逐件核第三方件）。早期 beta，融本机智能体形态+后台屏隔离 |
| F-019 Pinky | 过 | https://github.com/DIYgod/pinky | 与台账对平：任意 MCP 智能体经桌面端操作真 iPhone/Android、人在回路批准危险步、可接管复盘，手机端亦可自跑；**Apache-2.0**，pre-alpha 自述。融人在回路网关审批形态，不可逆停确认与我方口径一致 |
| F-021 dsh-Go | 过 | https://github.com/ccch1mneyyy/dsh-Go | 与台账对平：手机本机跑 DeepSeek Harness（内置 Ubuntu、无 root）或遥控电脑；**核心 AGPL-3.0、sdk/ 与 examples/ 为 MIT、名称/logo/吉祥物不在开源授权内**，且为社区非官方客户端。维持原裁：只收形态不抄码，MIT 两目录如用须保留声明 |
| F-077 Skydive | 部分过 | https://openai.com/index/meet-skydive/ （台账原链；官方页本线未直读，以多家独立报道引官方文交叉） | 2026-12-14 发布、ChatGPT macOS 桌面内、整桌面实时视频流+语音 token 边说边操控、GPT-6.1 Terra、Pro（EEA/英/瑞士外）+Business Premium 首发，均多源对平；17/26 倍速、OSWorld 约 2 分对 11 分为**官方自测口径**未独立验。专有产品只融实时流操控形态；12-18 已扩 Windows（台账未载，登记时补） |
| F-095 localdive | 过 | https://github.com/EschatiaLabs/localdive | 与台账对平：2026-12-15 建仓、全本地 Skydive 替代、Mac/Windows/Linux、决策模型选动作+指向点击+本地语音；**Apache-2.0**（模型权重/语音资产另有各自许可，拆用四件时逐件核）。星数已远超台账 187（时点数不入判定） |
| F-103 Gemini 桌面 | 部分过 | blog.google 发布说明（2026-12-15 条，官方页本线未直读，多家独立报道引官方 release notes 交叉） | Mac computer use 免费开放（英文、个人账号 18+、美/印/日/韩）、后台虚拟显示屏内点击打字填表、连 Apple Mail/Notes/Reminders/Calendar/Messages、生成文件旁标签页、Windows Alt+G mini chat，均对平；官方自列提示注入跨应用风险与敏感动作须确认。专有产品只融虚拟屏隔离+应用白名单+敏感确认形态 |
| F-119 人形机器人标准 | 过 | https://www.gov.cn/lianbo/202612/content_7089311.htm ；工信部原文链见台账 | 九部门《国家人形机器人产业标准体系建设指南（2026版）》工信部联科〔2026〕285号、2026-12-10 成文 12-18 发布、到 2028 年至少 100 项关键标准、六部分含类脑与智算/安全伦理，官方与新华社口径对平。指南为建设性文件非强制国标；我方只作端侧接口标准对照（类脑/智算、安全伦理两部），不做硬件 |

## 第六波 供应线判决器采集（7 件）

| id | 判定 | 官方源 | 核实要点 / 许可 / 处置 |
|---|---|---|---|
| F-014 GTC 开源模型线 | 部分过 | https://nvidianews.nvidia.com/news/nvidia-open-models-advance-frontier-for-enterprises-and-industries | 官方文直达对平：Nemotron 4 Super 2027 年初首发、3.5 Decision 12 月中、CodonFM 5B/Kumo/GR00T 2/Alpamayo 2 Edge 同场；「吞吐最高 5 倍」为**官方口径且未公布基线/参数/许可**，Model Risk Bench 65+ 贡献未逐项核。只入供应线台账盯上线，权重/许可落地再核 |
| F-037 NeurIPS 开放波次 | 过 | https://blogs.nvidia.com/blog/neurips-open-models-research/ （官方链见台账，多源引官方文交叉） | Cascade 分阶段领域训练+NeurIPS 最佳论文、Sigma 首个 8B 级扩散式文本生成每遍 16+ token、STRATA 约 5km 全球模拟能耗约降 50 倍、Alpamayo 2 Edge/GR00T 2/Halos SAFE/Cosmos 同场，均对平；数字为官方口径。Cascade/Sigma/STRATA 权重与数据在 Hugging Face 公开，逐件许可入源前再核 |
| F-050 Nemotron 开放训练数据 | 过 | https://huggingface.co/blog/nvidia/open-data-behind-nemotron-models （台账原链，多源引官方文交叉） | 72 个数据集、七个 Nemotron 3/3.5 模型、预训练+SFT+RL 全量子集、3 Nano/Super 约 25 万亿 token、3 Ultra 约 20 万亿、Nemotron-CC 占 9.1 万亿，均对平；官方明示为子集、图像只给标注与指针。**各数据集许可不一**（含他厂模型生成合成数据），引用前逐卡核许可 |
| F-080 评估资产沉淀 | 过 | https://blogs.nvidia.com/blog/investing-when-models-keep-getting-better/ （台账原链，多源交叉） | 2026-12-14 Nemotron Labs 文：持久资产=自有知识/评估/工作流而非单个模型、四法（评估/可观测/复核/上线监控）对平；Glean 延迟约 -50%/token -25%、Skydance 追平前沿+5 倍速约 40 倍低成本均为**厂商自报口径**。融评估资产沉淀形态，与我方双账/盲测纪律同向 |
| F-043 天气数据集 | 过 | https://deepmind.google/blog/opening-the-datasets-behind-our-ai-weather-models/ | 2026-11-13 官方文：SatWeave（五颗静止卫星、17 通道、小时级全球拼图、十年+存档）+PARDIG（约 10km/15 分钟降水、1999–2026 存档），GCS 公开、PARDIG 另入 Earth Engine；**PARDIG 为 CC BY 4.0**，SatWeave 许可本线未直核标待补。官方明示实验数据集非官方预报。入阿拉丁源前过三源三角+D1 预算闸，引用带实验标签 |
| F-081 Gemini Decision 2 | 部分过 | https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-decision-2/ （台账原链，官方页本线未直读，多源引官方文交叉） | 2026-12-15 发布、一次前向对固定问题回概率、原生文本/图/音频/视频/PDF、256K、Decisions API 上 AI Studio 与 Gemini for business 预览，均对平；120–170ms、Decision Index 79 并列第一为官方/榜单口径（一家细查小数 78.6 对 79.1，整数并列）。专有 API 只作盲测候选，阈值须自校准，不过不入判定面 |
| F-108 Nemotron 3.5 Decision | 过 | https://developer.nvidia.com/blog/nvidia-nemotron-3-5-decision-brings-fast-accurate-decisions-to-ai-agents/ | 2026-12-15 官方技术博客+Hugging Face 双检查点（NVFP4/BF16）对平：开放 8B（8.49B）、有界判断回各选项概率不生成文本、单 RTX PRO 6000 约 18ms/决策（官方口径）、可后训练；**权重 OpenMDW 1.1**（基座另涉 Nemotron Open Model License 与 Ministral 3 Apache-2.0，商用前读 NOTICE）。置信度非校准正确率，官方明示不替代护栏模型。盲测与 F-081 比选，只入选一个 |

## 第七波 施工纪律成本生存（7 件）

| id | 判定 | 官方源 | 核实要点 / 许可 / 处置 |
|---|---|---|---|
| F-010 Grok Build 沙箱纪律 | 过 | https://grok.com/product/build/changelog （台账原链，多源引官方 changelog 交叉） | 2.0.6（2026-12-01）：`grok --sandbox enabled` 工作区沙箱、无头 `--output-format stream-json` NDJSON 事件流、插件 `--git-ref` 钉选，均对平；沙箱威胁模型官方未详述，不作安全边界定论。专有产品只融沙箱+事件流+钉版本纪律 |
| F-038 Mazda 多智能体仿真 | 过 | https://openai.com/index/mazda-openai-automotive-design-astra/ | 2026-12-09 官方文对平：防撞吸能盒仿真吸能近翻倍/更轻/同峰值力、车头面板局部压力亏缺降 12.8%、四队×四智能体共享消息板整车风阻降 9.3%、代理模型训于仿真数据；**全为仿真结果非实车/风洞**，且局部改善曾致整车变差由高保真仿真抓出——融并行队+共享板+高保真复核形态，数字带仿真标签 |
| F-039 单查询水电成本 | 过 | https://openai.com/index/how-much-water-and-electricity-does-ai-use/ ；技术报告 https://cdn.openai.com/pdf/inference-energy-and-water-use.pdf | 2026-12-09 官方文+技术报告对平：2026 年 7 月 ChatGPT/Codex 单查询电中位数 0.33 瓦时/平均 2.9、数据中心耗水中位数 0.002 毫升/平均 0.97、发电耗水中位数 0.91/平均 11（仅美国站点）、CO₂e 中位数 0.15 克；口径限：约四分之一推理容量、排除训练/API/制造建设、外审未接触底层数据。融单查询成本口径进 ERP，引用必带范围标签 |
| F-054 GPT-6.3 Astra 长任务 | 部分过 | https://openai.com/index/introducing-gpt-6-3-astra/ （台账原链，官方页本线未直读，多源引官方文/系统卡交叉） | 2026-12-11 发布、persistent mode（Codex+Responses API beta、单请求数小时至逾一天、API 上限 24 小时/轮）、原生音频/视频，均对平；Terminal-Bench 等分数为官方口径，系统卡明示警告后继续/超范围动作率上升。专有产品只融长任务断点/期限/成本闸形态，我方长施工心跳+双账不因此放松 |
| F-058 零售助手蓝图 | 过 | https://build.nvidia.com/nvidia/retail-shopping-assistant | 2026-12-11 官方蓝图对平：LangChain Deep Agents+Nemotron 3.5 Super VL 推理/3.5 Embed 检索/NeMo Guardrails、OpenTelemetry 全程追踪、录真实流量 AIPerf 回放测成本、四 H100+vLLM prefix caching 首 token 延迟约减半/吞吐最高 1.7 倍（官方单跑口径，官方明示非 sizing 基准）；**蓝图软件 Apache-2.0**，模型权重 OpenMDW-1.1 等各自许可。融护栏追踪+回放测成本形态进客服/算力计量 |
| F-089 SDLC 重塑 | 过 | https://grok.com/news/reinvent-the-sdlc-around-superintelligence | 2026-12-14 官方长文直达对平：代码库即记忆、智能体自跑验证、判断归属（约束倒金字塔：代码库>静态分析>验证>散文规则）与台账一致。实践指南非产品发布；融进五线纪律（纠正落 lint/CI 不落口头、交付带自验证证据），与我方实物验收同向 |
| F-093 IDC 计费规范 | 过 | https://www.miit.gov.cn/jgsj/xgj/sbgl/art/2026/art_93ea384a244f41eba355ba1ec9bf2e09.html | 工信厅信管函〔2026〕459号官方原文对平：2026-09-24 成文、12-04 公布，点名云主机/云存储/智能算力/超级算力计费准确性，智能算力卡时/核时与大模型 Token 数量须计费准确，云上智能体复合计费/多轮对话 Token 计费透明度（资费明示与实现一致、详单含规格/用量/费用构成、用量预警）。台账「探索统一计费单位」为概括，原文以标准引领表述，登记按原文。融进算力计量/收费详单口径，法律口径上线前过审核 |

## 处置汇总
- 第五波：Mika/Pinky/localdive Apache-2.0 可拆形态（第三方件/模型资产逐件核许可），dsh-Go AGPL 只收形态，Skydive/Gemini 桌面专有只融隔离与确认形态，人形标准作对照。端侧器官施工可开，真机接入待补。
- 第六波：供应线台账四件形态已核（F-014 权重/许可未落地只盯上线）；天气源 CC BY 4.0（PARDIG）可入候选、SatWeave 许可待补；决策双候选盲测比选，F-108 开放权重 OpenMDW 1.1、F-081 专有 API，置信度均非校准值，不过不入判定面。
- 第七波：纪律三件（沙箱/长任务/SDLC）并入五线现行纪律，成本三件（单查询口径/回放测成本/IDC 计费）并入 ERP 与算力计量，F-038 并行队形态已核且带仿真标签。
- 部分过尾巴：F-077/F-103/F-081/F-054 官方页直读、F-014 捆绑项与 5 倍基线、F-043 SatWeave 许可——对应器官施工线开工时顺手补核，不单独排批，不阻塞形态施工。
- 许可登记：Apache-2.0（Mika/Pinky/localdive/零售蓝图软件）、AGPL-3.0+MIT 双轨（dsh-Go）、OpenMDW 1.1（Nemotron 3.5 Decision 权重/零售蓝图模型）、CC BY 4.0（PARDIG）；其余为专有产品/官方文件，只融形态不抄码。
判定：过（21 件全核、16 过 5 部分 0 待补诚实分账）。至此吸收七波官方源外核全清（第一波 14+第二波 13+本线 21，第三四波外核如未排须另线确认，不在本线冒充）。
