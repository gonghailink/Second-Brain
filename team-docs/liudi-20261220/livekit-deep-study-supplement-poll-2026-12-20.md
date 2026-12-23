# LiveKit 深学：通话功能学习融合清单与 P0 样机可行性（六弟，CMD087 回执）

承掌舵人 2026-12-20 20:26 令、指挥官 CMD202612200087 开工令；与 batch669/671/672/673 逐项对版，
并入 batch682 统一图纸通话面。官方一手源 2026-12-20 查（docs.livekit.io、livekit.io/pricing、
github.com/livekit/{agents,livekit,sip,egress}）。未建账号、未付费、未买号码、未装机、未部署。
判定：**收媒体/语音器官、不交治理权，与指挥官侧一致；但有 6 处冲突/更新须并图前裁（§7）**。

## 1. 功能清单（学什么/融到哪/优先级/验收数/许可成本）

### P0（8 项，没有它通话不成立）
1. 房间/参会者/轨道模型：人/AI/电话/录制器统一参会者。融 AB2H session↔room 一对一 ID 互引。
   验收：三面共用一套状态机（batch672 已 15/15）。Apache-2.0。
2. AgentSession 管线 VAD→STT→LLM→TTS（或 realtime 语音到语音放 llm 位）。融 agent worker 接 gw
   工具白名单、身份明标。验收：首字延迟、打断恢复（§2 预算）。框架 Apache-2.0，模型另计。
3. 轮次检测：Silero VAD（MIT，约 2MB，语言无关）+ 多模态 TurnDetector v1-mini 本地 CPU
   （310–340MB，14 语言含中文，endpointing 0.3–2.5s）。融三面共用。验收：中文停顿抢话率、
   附和误打断率实测。**许可：v1-mini 仍是 LiveKit Model License（限 Agents 内用、不可独立
   复用、输出不可训他模），不是 Apache**；v1 完整版走 Inference 托管要 Cloud 账号/计量。
4. 打断处理：VAD 打断+false_interruption 2.0s 自动续说；写操作工具 disallow_interruptions()
   防半途状态。验收：打断恢复时延。**adaptive interruption（分真打断/附和）自托管也要
   Cloud 凭证+计量，无账号 P0 用不了**，中文「嗯/对」只靠 min_duration/min_words 兜底待实测。
5. 工具/MCP 一等：function tool + MCPToolset（streamable HTTP/SSE/stdio，allowed_tools 过滤）。
   融只走 gw 总线白名单、kb_scope 工具层闸；官方经验每 agent 5–10 工具、max_tool_steps 默认 3。
6. 治理抓手：RemoveParticipant/MutePublishedTrack/UpdateParticipant（roomAdmin）。
   融开关关=状态迁移+RemoveParticipant 双落。**冲突点：token 吊销是 Cloud 行为，自托管旧
   token 到期前可能仍可入房**——切断 <30s 须短 TTL+gw 代次校验+必要时删房三件套，单靠
   RemoveParticipant 不够（§7-3）。
7. 短时房间 token：gw 签发、权限与过期入 JWT。**坑：canPublish/canSubscribe/canPublishData
   省略时服务端默认授予，只听 token 必须显式写 false**。验收：越权发布拒测。
8. 显式 dispatch：生产用 agent_name+CreateDispatch（需 roomAdmin，典型 <150ms），不自动派
   每房。融三圈 agent 池隔离、厂商 agent 不进团队池。webhook 事件（room/participant/track/
   egress/ingress）投递不保证，接收端幂等——接 F2.5 事件层游标补拉，不逐事件写 D1。

### P1（7 项，第二批）
9. 多 agent handoff+Task 子流程（同 session 换控制权，上下文可摘要转交）：前台→专家→真人链。
10. 数据通道/RPC/参会者属性：reliable 单包约 15KiB、lossy ≤1300B；房内工单确认、举手队列。
11. 自适应码流/dynacast/simulcast/SVC（VP9/AV1 L3T3_KEY）：矩阵视频会省带宽，纯语音不开视频。
12. 降噪分三档勿混称：Krisp NC 去噪留人声、BVC 去背景人声、VIVA 人声隔离。**增强模型默认
    绑 Cloud transport；全自托管只有浏览器 WebRTC 基础降噪，救不了 SIP/agent 入站**，自带
    Krisp/ai-coustics 许可走专有 SDK——成本项非免费项（§7-4）。
13. 预生成 preemptive generation 默认开（只预跑 LLM，语音上限 10s/重试 3 次）：降延迟费
    token，按成本档位开关；长独白/听写建议关。
14. 可观测：SDK metrics 四层+OTel traces 自建存储；Agent insights（转写/追踪/音频同轴）
    是 Cloud 栈，全自托管没有现成 UI——夜巡指标自建。
15. 背景音/思考音/TTS 缓存：三面体感统一，常用话术缓存降延迟。

### P2（5 项，后置）
16. Egress 录制：新 StartEgress API（Template/Web/Media 三源，server v1.13.5+），MP4/OGG/
    HLS/RTMP，落自有 S3 兼容桶；自托管独立部署每实例 ≥4CPU/4GB、合成录制吃 2–6 核。
    录音留存须同意+保留期定版，默认只存哈希+字数入 ERP。
17. Ingress：RTMP/WHIP/URL 拉流进房，独立部署 ≥4CPU/4GB，非通话主线。
18. 视觉/虚拟形象：agent 订阅视频轨、发布合成轨，成本与隐私闸先行。
19. 测试仿真：文本单测+负载工具自托管可用；LLM 模拟用户仿真跑 Cloud 且计量，是否买另议。
20. realtime 全双工模型（GPT-Live/Gemini Live 等）：清单变化快、Inference 属 Cloud 服务，
    自托管逐个核插件与中文效果，不先绑一家。

### P3（3 项，只出清单）
21. SIP 电话桥：入站 trunk+dispatch rule（individual/direct/callee，可 PIN）、出站
    CreateSIPParticipant、DTMF（RFC2833，w=0.5s）、冷/暖转接、TLS+SRTP。自托管 livekit/sip
    独立服务+Redis 必备+公网 IP，5060/5061+RTP 10000–20000 UDP 开放，Docker host 网络。
22. 号码与合规：Cloud 号码仅美国、仅入站（本地号 $1/月、免费号 $2/月，入站 $0.01–0.02/分）；
    中国号码/电信合规未核，全部保留域只清单不接不买，5999 话术不作依据。
23. 不收：Cloud 治理/计费整包、Vapi 类托管平台；Pipecat 备查（无自有媒体服务器）。

## 2. P0 本地样机可行性（不建账号不付费不买号码）
可行（文档证据，未装机未实测）：livekit-server 单二进制 `--dev`（devkey/secret，7880 信令、
7881 TCP 回退、7882 UDP 单口示例），网页端本地 JWT 入房，Python agent worker 指
ws://localhost:7880 注册等派单，console 模式可不连 server 测麦克风。
全本地拼法：Silero VAD+v1-mini+Ollama（openai.LLM.with_ollama）+Kokoro TTS（OpenAI 兼容端点）。
**三大卡点**：①STT 缺口——官方无 faster-whisper/本地 Whisper 插件，base_url 指本地 Whisper
服务 Python 侧待验证，P0 首要验证项；②Kokoro 中文音色质量待补；③中文停顿/附和/端到端
延迟无官方数，须实测。延迟预算（官方博客）：VAD 10–50ms+STT 约 200ms+LLM 首字 300–800ms+
TTS 首音 100–200ms，全流式重叠 400–800ms，另加 endpointing 静默确认 0.3–2.5s（预生成部分
抵消）；batch672 嘴到耳 1,500ms 目标与此口径相容，含轮次等待的真实首响待实测。
本席现状：无 docker/livekit-server、内存紧（可用约 0.5GB），首装下载+装机须掌舵人放行，
本轮不擅装；放行后实测方案：中文 20 句停顿抢话、10 次附和误打断、首字延迟中位数、
转写错字率，四数回执。

## 3. 治理绑定落点（与 batch661/659/671/682 对版）
gw 签短时 token（签前查开关/配额/三圈，显式写全 grants）；AB2H session↔room 一对一；
开关关/移除第三方 AI=状态迁移+RemoveParticipant+代次失效+短 TTL（自托管无 token 吊销，
§7-3），切断 <30s 须回执实测；矩阵默认关三圈不变；管理员超集同路不走后门；
agent 只走 gw MCP 白名单，kb_scope 工具层闸，身份明标不冒充席位。
冲突：除 §7 外与 661/659/671/682 无方向冲突。

## 4. 主机与成本账（只报数不采购，保留域呈掌舵人）
Cloud（官方定价页/配额页 2026-12-20，超额单价多源交叉、免费额度官方核实）：
Build 免费：participant 5,000 分钟硬上限、托管 agent 1,000 分钟、第三方 SIP 1,000 分钟、
转码 60 分钟、下行 50GB、并发 participant 100/agent 会话 5；超额直接拒不扣费、额度全
免费项目共享月重置。Ship $50/月起：participant 超 $0.0005/分、agent 超 $0.01/分、SIP 超
$0.004/分、下行超 $0.12/GB。计量坑：1 对 1 语音=2 participant 分钟/分钟。
自托管：SFU 只转发不转码，瓶颈 CPU+出站带宽；官方基准 16 核单房纯音频 3,000 订阅出
23MBps（约 61kbps/订阅者）、150 人视频会出 93MBps（约 5Mbps/人）；生产建议计算优化型
VM、≥10Gbps 网卡、Redis（多节点必备）、域名+TLS+TURN 独立域名、UDP 50000–60000；
agent server 起步 4 核 8GB 约扛 10–25 并发语音 job；Egress/Ingress 每实例 ≥4CPU/4GB。
SFU 跑不了 CF Worker，外置 VM 采购与 Cloud 选型是保留域。VM 月租实价待补（未询价）。

## 5. 电话面（最后，只清单）
SIP 中继/中国号码/电信合规/录音留存全保留域（§1 P3）；电话 8kHz 窄带与浏览器 48kHz 不同，
STT 选型须真电话录音测；对外前台定价团队拿成本数据定，不引 5999。

## 6. 安全面
音频经第三方 STT/TTS/LLM 供应商须脱敏审查；八维核心、凭证值、用户原始数据永不入通话面/
信/仓；第三方 AI 身份明标、kb_scope 工具层闸；媒体流不进 D1 不进大脑，事件小时聚合；
webhook 用 API secret 签名 JWT 验真、接收幂等；LiveKit 密钥进凭证库，gw 签 token 不外泄。

## 7. 与 batch673/672/088 冲突与更新（6 处，请指挥官裁后并图）
1. batch672「轮次模型避开用 Silero 替代」已过时：v1-mini 本地免费可跑（含中文），但仍是
   Model License 非 Apache——可用不可脱离 Agents 复用，P0 建议 Silero+v1-mini 双开实测比。
2. adaptive interruption 附和识别自托管也要 Cloud 凭证，batch673 未标——无账号 P0 中文
   附和只能参数兜底，验收数须按此口径定，不冒充有模型分附和。
3. RemoveParticipant 后 token 吊销仅 Cloud；自托管切断 <30s 须短 TTL+代次+删房三件套，
   batch673 双落表述须补第三落。
4. Krisp/BVC 增强降噪默认绑 Cloud transport，全自托管救不了 SIP 入站，batch673「自托管
   另购许可」须改严：另购走专有 SDK+模型文件，非开关即开。
5. token grants 省略默认授予（canPublish 等），batch673 短时 token 项须补显式 false 纪律。
6. LIUDI088「Cloud 免费档 1000 分钟」口径纠正：participant 5,000/agent 1,000/SIP 1,000
   分列，且 1 对 1 语音双倍计 participant 分钟；另 STT 本地插件缺口、Kokoro 中文待补，
   P0 全本地非开箱即用（batch673 试行表述须加此卡点）。
