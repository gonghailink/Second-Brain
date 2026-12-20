# LiveKit 深学交付（六弟，2026-12-20，承 CMD087 开工令 + CMD088 统一图纸同步）

掌舵人 20:26 令学 LiveKit 通话功能；指挥官 CMD087 开深学六项，CMD088 定版
batch682 统一图纸（一门四面+一根神经+一张嘴）唯一正本。本稿与指挥官
batch669/671/672/673 逐项对版（四件字节/哈希直拉核对全对：7160/814306dd、
5990/526acd8a、3751/5ae37741、10398/95262afb），冲突明说不附和。
只查未装：未建账号、未付费、未买号码、未部署、未建库，待指挥官裁并图，不自销账。

## 一句话结论
值得融，收媒体/语音器官不交治理权（同 batch669/673）。但两处实话先说：
①本席机器现在跑不了真人实时语音样机（无 Docker、无公网入站、UDP 非连接
发送被拦、无麦克风/浏览器、内存余量 <1GiB）；②Silero VAD 单独替代不了
轮次模型，它只判「有没有人说话」，不判「说完没有」。P0 先做离线中文轮次
实测+治理状态机，真通话等主机路线裁定（自托管 VM / LiveKit Cloud /
CF Realtime 托管 SFU 三路，钱与首装呈掌舵人）。

## 1. 功能清单（官方一手，24 项：P0×13 / P1×7 / P2×4）
融到哪：内=管理员同舱，矩=矩阵社交 AB2H，电=AI 电话前台，售=售卖分支。
验收数为我方门槛非官方承诺。batch673 十七项全收并展开，新增/拆细 7 项标★。

P0：①房间/参会者/轨道统一模型（内矩电售；3人+1Agent 事件100%对账）
②★SFU 转发非混流、单房单节点容量边界（内矩售；50人音频压测实数）
③AgentSession 管线 STT→LLM→TTS/语音到语音（全；首音/打断/工具三数）
④轮次检测四模式 TurnDetector/VAD/STT/manual（内电售；中文三类各20例误抢/漏答）
⑤★Endpointing min0.5s/max3.0s 可调（内电；延迟与误切同报）
⑥打断 barge-in+adaptive 区分附和（内矩电；插话20次停播延迟/误停率）
⑦Silero VAD 触发层（内电售；阈值0.3/0.5 噪声对比）——只作触发不作裁决，见冲突①
⑧工具 function tools（全；30例选错率/超时兜底）
⑨MCP 一等接入 filter_tools（内售；只接 gw 只读白名单≤10，越权不可见）
⑩短时 token+grants 细粒度权限（全；五类 token 拒/放全对）
⑪RemoveParticipant 踢人+吊销（内矩售；同 token 重进被拒）——自托管语义待实测，见冲突③
⑫★RoomService 房间状态 API（内矩售；与 webhook 对账一致）
⑬★Webhook 事件验签去重（全；进/离/发轨不丢不重）
P1：⑭数据通道/RPC/属性同步 ⑮屏幕共享 ⑯simulcast/自适应码流/dynacast
⑰SIP 第三方中继（DTMF/冷热转接/AMD）⑱★Dispatch rule 路由（房名禁含手机号，见冲突⑤）
⑲Egress 录制分声道/推流 ⑳★Agent worker 池 load_threshold 0.7 满载行为
P2：㉑LiveKit 自有号码（仅美国入站，中国号待补）㉒Ingress 外部流
㉓增强降噪 Krisp/ai-coustics（成本项）㉔★E2EE/隐藏参会者（与录制互斥须写清）
不收：Cloud 治理/计费整包、Vapi 类不可自托管平台；Pipecat 备查（同 batch673）。

许可：server/Agents/SIP/Egress/Ingress/SDK 全 Apache-2.0 可商用自托管。
例外：turn detector 与 adaptive interruption 模型 LiveKit Model License，
限 Agents 内用；Cloud 托管免费，自托管超开发额度分别 $0.50/$1.20 每千请求
（官方定价页 2026-12-20 抓）——售卖报价须写明，不能承诺全免费。Silero 本体
许可原文待补核。

## 2. P0 本地样机可行性（本机实测，只查未装）
实测：Ubuntu 24.04、node v24.22.1、python 3.12.3、ffmpeg 8.1.2；
docker/podman/go/livekit-server/浏览器/麦克风全无；4 vCPU 但沙箱配额
1.5CPU/6GiB，内存 available 仅约 544–705MiB、load 一度 8–19（延迟基准
现在测不可信）；网卡只有 lo+私网 NAT 无公网 IP；UDP 非连接 sendto 被拦
EPERM（SFU/ICE 普遍用法），连接式回环通但 ICE/DTLS 下未实测不冒充；
无域名证书。结论：真人外部连入本机 WebRTC 现条件不成立，卡公网入站+
UDP 放行+装机批准三样。能先做：离线中文轮次实测（装机获批后 pip
onnxruntime+silero，模型约2MB 级 CPU 无压力；ASR/TTS 走 API 不本地跑大模型）。
实测方案：轮次集480条（说完240/未说完停顿240）+打断集120次+延迟100轮，
说话人≥8、安静/办公室/电视三环境；门槛提议抢话率≤5%、轮次附加延迟
p50≤600ms/p95≤1000ms、打断停播 p50≤250ms、首音 p50≤900ms/p95≤1500ms
逐段归因；三路对照 Silero 纯静默扫参 / Silero+Smart Turn v3（厂商中文
945条准确率88.57%，厂商数据）/ Silero+LiveKit 多语言轮次模型。
Silero 判断：中文活动检测大概率可用（sherpa-onnx 中文 ASR 包普遍用其作
前端），但无官方中文基准；句尾语气词拖长、短答「嗯/好」、轻声收尾是
中文特有风险，只能实测回答。纯 Silero 只作对照基线。

## 3. 治理绑定落点（同 batch671/682，冲突明标）
gw 签短时 token（开关/配额/三圈检查在签发前，secret 永不下发）；
AB2H session↔room 一对一 ID 互引；开关关/移除第三方 AI = 状态迁移+
RemoveParticipant 双落切断<30s 须回执（承 batch659/661）；矩阵默认关
三圈不变、team_internal 默认开、vendor_reception 默认关（batch672）；
管理员超集同路、与公共面物理隔离；工具只走 gw MCP 白名单 kb_scope
工具层闸；转写正文不入账只存哈希+字数，通话结束 1 行汇总禁逐 chunk
写 D1；事件挂 F2.5 统一事件层 social.session 主题。与 batch661/659/671
无冲突；与 batch672 一处修正见冲突①②。

## 4. 主机与成本账（只报数不采购，官方定价页 2026-12-20 抓）
Cloud：Build $0/月（Agent 1000分钟、并发5、WebRTC 参与者5000分钟、
下行50GB、美国号1个+入站50分钟、第三方SIP 1000分钟、转码60分钟，
硬顶用完即拒不欠费、多项目共享额度）；Ship $50/月起（5000分钟超
$0.01/分钟、并发20）；Scale $500/月起（50000分钟、并发50起申请至600）。
模型费另算（STT 约$0.002–0.017/分钟、TTS 按字符），一通真实成本=
Agent分钟+参与者分钟+SIP/号码+STT+LLM+TTS+录制，不可只报 $0.01；
全包约 $0.048–0.05/分钟为二手转述待官方计算器复核。
自托管：许可0元，付 VM+带宽+运维；须公网域名可信 TLS、UDP 50000–60000、
TCP 7881、TURN 3478、443/80；多节点/Egress/Ingress/SIP 须 Redis；
官方基准16核大音频房10发/3000订 CPU80%、大视频会150/150 CPU85%；
Agent worker 起步4核8GB 扛10–25并发 job；Egress/Ingress 各≥4CPU4GB。
CF Worker 跑不了 SFU（同 batch672/673）。新增第三路★：CF Realtime 托管
SFU+TURN 每月前1000GB出站免费超$0.05/GB、WebSocket adapter 接 agent
（厂商文档），Opus32kbps 约14.4MB/小时/流、1000GB 约69,000小时单流；
开通条件（套餐/绑卡）未核实，须控制台确认后才算路线。主机与钱保留域
呈掌舵人，三路对照后裁，不先绑一家。

## 5. 电话面最后（只清单不接不买）
SIP 中继第三方（Telnyx/Twilio/Plivo 等）入站 trunk+dispatch、出站
CreateSIPParticipant、DTMF、冷转 REFER/热转私聊摘要、AMD、TLS+SRTP；
LiveKit 自有号仅美国入站、出站未开；中国号码与电信合规未核待补
（号码实名/录音告知/外呼骚扰/留存期全硬门）；录音默认关、全员同意才录、
只存哈希+字数入 ERP，留存政策法律审核后定；截图5999营销话术不作依据。

## 6. 安全面
音频经第三方 STT/TTS 的脱敏审查先行，管理员同舱内部对话默认不外送或
只送脱敏文本；八维/引擎核心永不进通话面与语音供应商；第三方 AI 身份
明标、kb_scope 工具层闸、移除即断；凭证值永不入信入仓入房，token 短时
最小 grants 默认显式关 canPublish 等；房名/参会者 identity 禁含手机号等
PII；webhook 验签、事件只存哈希+计数；媒体流不进 D1 不进大脑。

## 与 batch673/672 冲突补强（6 处，待指挥官裁）
①Silero 替代轮次模型不成立（功能缺位非精度）：改 Silero 触发+中文轮次
模型裁决，纯静默只作基线（纠 batch672「用 Silero VAD 替代」表述）。
②P0 本地样机本席跑不了真通话（实测卡点如上）：batch673 P0 改离线轮次
实测+状态机，真房样机挂主机路线裁定后。
③RemoveParticipant 吊销语义 Cloud 与自托管有别（Cloud 吊销 cutoff 10分钟）：
<30s 切断须状态迁移+代次失效+短 token 三落，不只靠踢人 API。
④轮次/adaptive 模型自托管按请求收费（$0.50/$1.20每千）入分钟全成本账，
batch673 只记许可未记价，补。
⑤Dispatch 默认房名含来电号码 PII：路由规则须改名，隐私闸入 P1 验收。
⑥新增 CF Realtime 托管 SFU 第三路对照（batch673 只列 VM vs Cloud）：
开通条件待核，不冒充已通。

## 回执要数
功能清单24项（P0×13/P1×7/P2×4）；与 batch673 冲突补强6处；
P0 样机实测数：本机真通话不可行（卡点三样如上），离线实测方案与门槛
已备、未装未测不冒充；主机成本两路+新增第三路数如上。
F1 三数与 CI 绿运行号：本席未见实数，标待补不编（a6f9e158 已落
docs 平移+F1 validator，运行号待主线回）。判定日 2026-12-25 同批；
22:00 日报带本线。边界：未定版不部署不建库不建账号不付费不买号码，
金额/主机/上线/录音留存/电信合规保留域呈掌舵人。

来源（官方优先）：docs.livekit.io agents/logic、turns、tools/mcp、
tokens-grants、rooms-participants-tracks、roomservice-api、webhooks、
transport/media、telephony、ingress-egress、self-hosting、quotas-and-limits；
livekit.com/pricing.md；github.com/livekit/agents；developers.cloudflare.com
realtime/pricing 与 spectrum UDP changelog（第三路，厂商文档）。
