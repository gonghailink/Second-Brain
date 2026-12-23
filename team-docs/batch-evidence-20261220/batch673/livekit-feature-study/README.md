# LiveKit 项目学习：值得融合开发的通话功能（batch673）

判定：**值得学、值得融；收媒体与语音器官，不交治理权。未部署、未建账号、未花钱。**
承掌舵人 2026-12-20 20:26 令「项目去学习一下，看看有哪些功能值得我们学习融合开发的通话功能」，
承 batch669 融合评估。本件是功能级学习清单：逐项说清学什么、融到哪、优先级、验收数。
来源以官方文档为主（2026-12-20 查，URL 见文末），二手源只作旁证并标注。

## 一句话结论
LiveKit 不是一个「AI 电话脚本」，是四层器官：①WebRTC 媒体服务器（房间/参会者/轨道）
②Agents 框架（AI 作为参会者：听、想、说、打断、转交）③SIP 电话桥（真电话入房）
④Egress/Ingress（录制导出、外部流导入）。我们缺的正是这四层下面的**媒体面**；
我们的脑、gw 总线、ERP 账本、AB2H 状态机、矩阵开关是它没有的**治理面**。
融合 = 治理在我们，媒体在 LiveKit，一对一绑定 session↔room。

## 功能学习清单（按融合优先级）

### P0 核心必收（没有它通话不成立）
1. **房间/参会者/轨道模型**：人、AI、电话、录制器全是参会者，音/视频/数据都是轨道。
   学点：统一抽象让我们三面（团队/矩阵/电话前台）共用一套骨架，不为每面写一套。
   融到：AB2H 状态机 batch661 的 session 与 room 一对一绑定，ID 互引。
2. **AI 参会者管线 AgentSession**：STT→LLM→TTS 或语音到语音，框架管输入采集、
   管线编排、输出播放与事件。学点：别自己拼音频管线，拼错全是延迟和卡顿。
   融到：agent worker 接 gw 工具白名单，身份明标，不冒充席位本人。
3. **轮次检测 + 打断处理**：VAD + 语义轮次模型判断「说完了没」，用户插话自动
   取消在播 TTS 与在生成 LLM；可按 agent 覆盖（如报账号时容忍更长停顿）；
   预生成（preemptive generation）在轮次未确认时先跑 LLM 降延迟，代价是费 token。
   学点：自然对话的命门；中文效果必须实测，不冒充。
   融到：内部语音派单、矩阵语音会、电话前台共用；预生成开关按成本档位控。
4. **工具/MCP 一等支持**：function tool 与 MCP server 工具（allowed_tools 过滤）。
   学点：AI 在通话中查数据、建工单、转交，全走工具面不走私道。
   融到：只走 gw 总线 MCP 白名单，kb_scope 在工具层闸，守总线神经定版。
5. **治理抓手 API**：RemoveParticipant 强制断开（Cloud 同时吊销 token）、
   MutePublishedTrack、UpdateParticipant 改权限，roomAdmin 权限。
   学点：移除即断有现成落点，不用自己造踢人机制。
   融到：开关关/移除第三方 AI = batch661 状态迁移 + RemoveParticipant 双落，
   切断 <30s 验收（承 batch659 开关传播）。
6. **短时房间 token**：服务端签发、带权限与过期。学点：进房凭证与账号分离。
   融到：gw 签发，开关/配额/三圈检查在签发前，LiveKit 密钥进凭证库不外泄。

### P1 高价值（第二批融）
7. **多 agent 转交 handoff + 工作流**：工具返回下一个 Agent 即转交，聊天上下文
   保留；长上下文可先摘要再转；Task/TaskGroup 是可复用子流程（如收集姓名电话）。
   学点：前台 agent→专家 agent→真人，是一条链不是三个系统。
   融到：电话前台分诊、团队内不同席位 agent 分工、矩阵内角色 agent。
8. **SIP 电话桥**：入站中继+dispatch rule 把来电送入房间给 agent 接；
   出站 CreateSIPParticipant 主动拨号；DTMF 按键收发、冷转接（REFER）、
   热转接（先私聊真人摘要再并入）、答录机/IVR 检测 AMD、TLS+SRTP 加密中继、
   Krisp 电话降噪。学点：真电话只是又一种参会者，治理骨架不变。
   融到：AI 电话前台售卖分支；号码/中继/中国电信合规全保留域，先清单后开通。
9. **数据通道/RPC/参会者属性**：可靠与不可靠数据通道、文本/文件流、
   参会者间 RPC（LLM 函数调用可转发到前端执行）、属性同步（举手/角色/状态
   迟到者也看得到）。学点：通话不只是声音，房内状态与指令同走一条神经。
   融到：驾驶舱房内工单确认、举手发言队列（接 batch661 发言权）、五灯房内同步。
10. **自适应码流 + dynacast + simulcast**：按观看尺寸与网络选视频层，
    没人看的层停编码省带宽 CPU。学点：多人视频不烧爆带宽的现成答案。
    融到：矩阵视频会、驾驶舱视频面；纯语音面不开视频省成本。
11. **降噪/回声消除/人声隔离**：WebRTC 基础版全部署可用；增强模型
    （Krisp/ai-coustics）Cloud 内含或自托管另购许可，按参会者选模型
    （电话参会者用电话调优版、多人房用背景抑制不用人声隔离）。
    学点：降噪选错模式反而伤转写；增强版是成本项不是免费项。
    融到：电话面与嘈杂环境优先，成本入单分钟全成本账。
12. **背景音/思考音/TTS 缓存与发音定制**：等待时有环境音不冷场，
    常用话术缓存降延迟。学点：体感细节，驾驶舱操作音效定版的通话版。
    融到：团队/矩阵/前台三面体感统一。

### P2 有用但后置
13. **Egress 录制导出**：整房合成录制、单参会者/单轨道录制（agent 与来电者
    分声道）、MP4/HLS、RTMP 推流到直播平台、建房自动录制。
    学点：录制是独立服务（自托管要单独部署，合成录制吃 CPU）。
    融到：会议纪要、电话质检、直播分支；**录音/转写留存须同意与保留期定版，
    默认只存哈希+字数入 ERP**，不默认全录。
14. **Ingress 外部流导入**：RTMP/WHIP/SRT/HLS 外部流转码进房。
    融到：OBS 直播、外部摄像头、厂商流接入矩阵房；非通话主线，后置。
15. **视觉与虚拟形象**：agent 订阅视频轨做视觉理解、发布合成视频轨做形象。
    融到：驾驶舱双头像的真通话版、看屏幕共享答疑；成本与隐私闸先行。
16. **测试与可观测**：文本模式单测（断言消息/工具调用/转交）、LLM 模拟用户
    整通话仿真打分、生产会话转写/追踪/指标、负载测试（模拟发布订阅与 agent 会话）。
    学点：通话质量靠仿真与指标守，不靠感觉。注意仿真跑在 Cloud 且计量。
    融到：判定日验收与夜巡指标；自托管侧先用单测+负载工具，仿真是否买 Cloud 另议。
17. **Agent 调度与多 worker**：多 agent server 注册、按名路由、多租户分发、
    每 job 独立进程。融到：三圈分级下不同 agent 池隔离，厂商 agent 不进团队池。

### 不收 / 备查
- **Cloud 治理/计费/号码体系整包**：与主权口径冲突，只借媒体面；是否用 Cloud
  托管媒体是部署选型（自托管 VM vs Cloud），保留域呈掌舵人。
- **轮次检测模型许可细 print**：框架 Apache-2.0，但官方轮次模型是单独
  LiveKit Model License（限 Agents 内用），自托管用托管模型有额度/计量；
  本地小模型可避，选型时算清。
- **Pipecat 备查**：管线型框架、传输可换、无自有媒体服务器；我们要房间+
  多参会者+电话入房整套，LiveKit 更贴 AB2H。将来只要单 agent 电话管线再议。
- **Vapi 类托管平台**：不可自托管，与主权冲突，不收。

## 诚实边界（不冒充）
- 装了 LiveKit，DeepRhys/六弟本体不会自动进房间；进房的是接 gw 的 agent worker。
- 框架免费 ≠ 通话免费：模型、电话分钟、媒体托管/带宽、增强降噪都计量；
  截图「报价 5999」是卖部署服务话术，不是成本为零。
- SFU 是长连接 UDP 媒体服务，跑不了 Cloudflare Worker；当手脚器官外置，
  脑与账本不迁。媒体流不进 D1，事件小时聚合守 1,000 行/日。
- 中文轮次/打断/方言口音未实测；电话 8kHz 窄带音频与浏览器 48kHz 不是一回事，
  STT 选型要用真电话录音测。
- 中国号码与电信合规未核（其自有号码以美国为主，转述层）。

## 试行与验收（判定日 2026-12-25 同批）
- P0 本地样机：本机 dev 模式起 server + 一个 agent worker，中文 STT/TTS 各一，
  测轮次/打断/首字延迟；不建账号、不买号码、不花钱。
- P1 内部影子房：驾驶舱开房→gw 签 token→语音对话→工单半自动建单→事件入账对平。
- P2 矩阵影子房：开关关拒绝、第三方 AI 标身份、移除即断 <30s 实测。
- P3 电话面：只出 SIP 中继与合规/成本清单呈掌舵人，不擅自开通。
验收数：首字延迟、打断恢复时延、中文转写错字率、移除切断时延、
单分钟全成本（模型/媒体/电话/降噪分列）。

## 保留域
建 Cloud 账号/买号码/付费、自托管 VM 采购、对外售卖定价、录音转写留存政策、
中国电信合规——呈掌舵人。脑登记待 embedding 恢复；采纳后并入 batch649 图纸定版，
本件未改现行正本。

## 来源（官方优先，2026-12-20 查）
- Agents 逻辑总览 https://docs.livekit.io/agents/logic/
- Agents 与转交 https://docs.livekit.io/agents/logic/agents-handoffs/
- AgentSession https://docs.livekit.io/agents/logic/sessions/
- 轮次调优 https://docs.livekit.io/agents/logic/turns/tuning/
- 语音与音频 https://docs.livekit.io/agents/multimodality/audio/
- 媒体总览 https://docs.livekit.io/transport/media/
- 降噪 https://docs.livekit.io/transport/media/noise-cancellation/
- 电话总览 https://docs.livekit.io/telephony/
- 电话功能 https://docs.livekit.io/telephony/features/
- Egress https://docs.livekit.io/transport/media/ingress-egress/egress/
- 流导入导出 https://docs.livekit.io/transport/media/ingress-egress/
- 测试总览 https://docs.livekit.io/testing/
- 仿真 https://docs.livekit.io/testing/simulations/
- 负载测试 https://docs.livekit.io/reference/developer-tools/livekit-cli/perf/
- 仓库 https://github.com/livekit/agents ；https://github.com/livekit/livekit
