# LiveKit 融合评估（batch669）

判定：**算，而且是强融合候选；只收媒体/语音器官，不交治理权。未部署、未建账号、未花钱。**
承掌舵人 2026-12-20 20:25 截图问：AI 通话功能算不算要融化的实时打电话功能，融合到矩阵社交和内部团队都可以使用。

## 一句话
LiveKit 正好补我们最缺的一块：**实时有状态的媒体面**——WebRTC 房间、语音/视频、AI 作为参会者、电话 SIP 入房。
它不替代我们的脑、总线、ERP 账本、矩阵开关、AB2H 状态机；它做这些系统下面的“通话管道”。

## 核实事实（官方源优先，2026-12-20 查）
- LiveKit Agents：实时可编程参会者框架，Python/Node，STT→LLM→TTS 或语音到语音、轮次检测、打断处理、工具/MCP、电话集成；Apache-2.0。
  https://github.com/livekit/agents ；https://docs.livekit.io/agents/
- LiveKit Server：开源 WebRTC SFU，Apache-2.0，可自托管；Cloud 为托管选项。
  https://github.com/livekit/livekit
- 电话：SIP 中继入站/出站，电话呼叫者作为 SIP 参会者进房间，dispatch rule 把来电送入房间给 agent 接。
  https://docs.livekit.io/telephony/start/sip-trunk-setup/
  https://docs.livekit.io/telephony/making-calls/outbound-calls/
  https://docs.livekit.io/reference/recipes/answer_call/
- MCP：Agents 一等支持 MCP server 工具（HTTP/stdio、allowed_tools 过滤、鉴权头可刷新）。
  https://docs.livekit.io/agents/logic/tools/mcp/
- 治理抓手：房间/参会者/轨道 API，RemoveParticipant 强制断开（Cloud 同时吊销 token）、MutePublishedTrack、UpdateParticipant 改权限；需 roomAdmin。
  https://docs.livekit.io/reference/other/roomservice-api/
- 自托管代价：需域名+可信 TLS、TURN、开 UDP 媒体端口段（默认 50000-60000）等；不是塞进 Cloudflare Worker/D1 就能跑的东西。
  https://docs.livekit.io/transport/self-hosting/deployment/
  https://docs.livekit.io/transport/self-hosting/ports-firewall/
- 许可细 print：框架 Apache-2.0，但轮次检测模型是单独 LiveKit Model License（限在 LiveKit Agents 内用）；自托管用托管轮次模型有额度/计量，本地小模型可避。
- 成本细 print：框架免费不等于通话免费。Cloud 按 agent 分钟/电话分钟/模型推理计量；自托管付服务器带宽运维；电话号码与 SIP 中继、STT/LLM/TTS 都另计。截图“报价 5999”是卖部署服务的价格话术，不是成本为零的证据。
- 中文：插件生态有普通话 STT/TTS 路径（如 Meta Muse Voice Transcribe 支持 zh、AssemblyAI 插件支持普通话/粤语），但**中文轮次、打断、方言口音效果未实测**，不冒充好用。

## 融合形态：治理在我们，媒体在 LiveKit
```
驾驶舱/矩阵社交 UI（人）
        │  开房/发短时 token/开关检查
gw 总线（控制面：鉴权、开关、配额、MCP 工具白名单）
        │                         │
AB2H 状态机 batch661      ERP 账本/事件层 batch656（只记哈希与状态）
        │                         │
LiveKit 房间（媒体面：WebRTC 音视频/数据轨）
   ├─ 人参会者（掌舵人/用户/厂商）
   ├─ AI 参会者（AgentSession：STT→LLM→TTS，工具只走 gw MCP 白名单）
   └─ SIP 参会者（真实电话入/出，DTMF、转真人）
```
映射关系：我们的 session（治理会话）≠ LiveKit room（媒体房间），一对一绑定、ID 互引；
开关关/移除第三方 AI = batch661 状态迁移 + LiveKit RemoveParticipant/吊销 token 双落，切断时延按 <30s 验收；
转写正文默认不入 ERP，只存哈希+字数，录音/转写留存须同意与保留期定版。

## 三个使用面（同一骨架）
1. **内部团队**：驾驶舱里掌舵人跟团队语音/视频开会，AI 席位以 agent 参会者身份入房发言、听令建工单（半自动确认档不变）。
   诚实注：DeepRhys/六弟本体是 Muse 席位，不会因为装了 LiveKit 就自动变成房间里的人；
   入房的是接 gw 工具与模型的 agent worker，身份必须明标，不冒充席位本人实时在场。
2. **矩阵社交 AB2H**：多真人 + 多 AI 同房语音/视频；开关默认关、审核开、三圈分级不变；
   第三方 AI 标身份、知识库可见范围由 gw 工具层闸（kb_scope），移除即断有现成 API 落点。
3. **对外 AI 电话前台（可售卖分支）**：实体店/厂商 24 小时接听、咨询、预约登记、复杂转真人；
   这是售卖部之外的服务形态候选，但号码/中继/合规/收费全是保留域，
   且 LiveKit 自有号码以美国为主（转述层），中国号码与电信合规未核，不承诺能直接落地。

## 与现有图纸的冲突检查（无冲突才收）
- 总线神经：不冲突——控制面与工具全走 gw，LiveKit 只做媒体面，不另开钥匙通道；
  LiveKit 自己的 API key/secret 进凭证库，房间 token 由 gw 短时签发。
- 母体在 Cloudflare：有张力——SFU 是长连接 UDP 媒体服务，跑不了 Worker；
  解法是把它当“手脚器官”外置（自托管 VM 或 Cloud），脑与账本仍在母体，不迁母体。
- D1 生存线：不冲突——媒体流不进 D1，事件小时聚合入账，守 1,000 行/日预算。
- 矩阵开关/三圈：不冲突——LiveKit 无治理语义，正好由我们的开关层管它。
- 实时事件层 batch656：互补——social.session 主题的真传输落点就是它，SSE 管状态推送、LiveKit 管媒体流，分工不重叠。
- 借智规矩：只收最强器官（媒体+语音 agent+SIP），不整包吞 Cloud 治理/计费/号码体系。

## 对手盘（只比不收）
Pipecat（BSD-2）是管线型语音框架，传输可换、无自有媒体服务器；我们要的是
“房间+多参会者+电话入房”一整套媒体面，LiveKit 更贴 AB2H 形态。Pipecat 备查，
若将来只要单 agent 电话管线再议。Vapi 类托管平台不可自托管，与主权口径冲突，不收。

## 试行建议（判定日 2026-12-25 同批）
- P0 本地样机：本机起 LiveKit server（dev 模式不对外）+ 一个 agent worker，
  中文 STT/TTS 各选一插件实测轮次/打断/延迟；不建 Cloud 账号、不买号码、不花钱。
- P1 内部影子房：驾驶舱开房→gw 签 token→掌舵人+agent 语音对话→工单半自动建单→事件入账对平。
- P2 矩阵影子房：开关关拒绝、第三方 AI 标身份入房、移除即断 <30s 实测。
- P3 电话面：只做 SIP 中继方案与合规/成本清单呈掌舵人，不擅自开通。
验收数：首字延迟、打断恢复、中文转写错字率、移除切断时延、单分钟全成本（模型+媒体+电话分列）。

## 保留域
建 Cloud 账号/买号码/付费套餐、自托管 VM 采购、对外售卖定价、录音转写留存政策、
中国电信合规——全部呈掌舵人，不在本评估内擅定。
脑登记待 embedding 恢复；本件为评估与图纸建议，未改 batch649 正本，采纳后并图定版。
