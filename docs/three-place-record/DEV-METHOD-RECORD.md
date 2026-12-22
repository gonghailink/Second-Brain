# 开发方式记录正本（2026-12-22，草案层，未定版）

> 用途：防团队忘记「骨架/UI 开发方式 + 参考项目地址与借法」。本件是本地正本草案；
> 接近完美才定版入 Skill（掌舵人 2026-12-22 13:34–13:35），脑内正本待 embedding 恢复后原地登记回读。
> 真数口径：本件记录条目见文末计数；骨架保存≠部署，已部署 0、可开卖 0、插座生产接通 0/20 不变。

## 一、主干方式（掌舵人定，2026-12-22 14:20–14:35）

1. **先开发全部骨架，最后用 UI 接起来**（14:33）：UI 不先行、不逐栏目贴界面冒充进展；全部骨架齐后统一 UI 一副面孔，只调接口不改核心。
2. **栏目是切片单位**（14:31）：把栏目切开逐个开发骨架保存，矩阵社交只是其中一个栏目，无特殊件。
3. **能力为尺**（LIUDI077 转掌舵人判据）：单次能完整开发完一个栏目骨架（接口+功能+权限）就不切片，不能才切片；开工报真数变化验，误判当轮停线换切。
4. **复杂才切片**（14:24）：拟数阈值（未实测不定版）责任域≥3 / 插座≥5 / 改动>10 件 / 跨席翻行 / >半天，任一命中切片；全不命中不切。
5. **栏目内分功能文件**（14:35）：骨架内按功能类型切片开发不同功能文件，接口/功能/权限分文件，拼凑融合。
6. **骨架三齐**：接口（接口卡 9 键：输入/输出/字段/错误态/验收数）+ 功能 + 权限；保存判据=入仓+接口卡+测试全过+真数前后态（CMD107）。
7. **骨架五段** S0 定骨形→S1 立骨架→S2 跑通（测试+真数）→S3 UI 后贴（不触核心）→S4 界面迭代骨不动。判据正本：`../skeleton-first-criteria/SKELETON-FIRST-CRITERIA.md`，闸 `skeleton_gate.py` 实测样本 6（PASS5/BLOCK1 cockpit 厚 UI 反例）。
8. **定版时机**（13:34）：接近解决问题/接近完美才定版融入 Skill，否则定出的版是错误操作方式；未接近完美只商讨、实测、攒样本，草案明标草案。
9. **问法顺序**（14:13）：先问「怎样开发大项目」不预设答案，出现切片方式才追问「怎样才最完美」；互问先答对方问题（13:51）。
10. **模型串连上限**（14:03）：避免多模型串连致慢与漂移，最短链，拟上限 3 跳、第 4 跳须实测收益（提案未定版）。

## 二、多源完善八件（LIUDI082，CMD116 裁：全收，一件改后收）

1. converge 核查（spec-kit）：骨架保存前代码对接口卡逐栏核查，缺口自动成任务。
2. delta 口径（OpenSpec）：交付只写变化量。
3. 五步法（Grok/马斯克）：开工先质疑需求带人名、删除到加回 10%、自动化最后。
4. 责任域+拒绝项（Grok Bot）：每栏目骨架写明不做什么，防串界。
5. 文件不重叠派单（X/GitHub）：六线分文件不撞面。
6. 编排税+验收比（X/Gemini）：双账记编排开销；验收/施工比**改后收**——分轻审/深审分别算，不用单一 0.95–1.0。
7. 偏离记账（Gemini）：方向偏离次数×纠正响应入双账。
8. Blocked 升级（Grok）：卡住显式升级，保留域留人。

## 三、GitHub 开发方案参考（多源收集 10 件，融 8 / 改后融 2 / 不融 0）

正本：`../github-dev-schemes-multisource/GITHUB-DEV-SCHEMES.md`（含 schemes.json）。
Walking Skeleton 行走骨架（融，补骨架须真跑通非只保存）｜Vertical Slice 垂直切片（改后融，只取穿层不取薄 UI 早贴）｜Skeleton-First stub→mock→wire→fill（融）｜Contract-First 契约先行（融，对应接口卡 9 键，补契约测试）｜Package by Feature 功能包（融，补 rule-of-two 才抽共享）｜Small PR Slice Stack（改后融，10 文件/500 行拟数实测）｜Trunk+Feature Flag（融，补 flag owner+expiry）｜Brief+ADR+Rules 先决（融）｜Branch by Abstraction/Keystone（融，入口最后接=UI 最后）｜Risk-First 排序（融，栏目先险后易）。
关键差异诚实标：外部多薄 UI 早端到端、骨架早部署；我们全部骨架后统一 UI、保存未部署——差异成本须 UI 对接一轮样本验。
六弟另收集（LIUDI084，2026-12 中第三方快照、非 GitHub API 直查，如实标注）：https://github.com/obra/superpowers 约340K星、https://github.com/github/spec-kit 约156K星（converge 核查）、https://github.com/Fission-AI/OpenSpec 约77K星（delta specs）、https://github.com/bmad-code-org/BMAD-METHOD 约57K星、https://github.com/gastownhall/gastown 19,160星；证据 agent-large-project-methods-research-2026-12-22.md 5,599B sha256 9fdc80f5。许可逐件核待办。借法：不整包照抄，只抽器官补主干。

## 四、参考项目 agentgateway（掌舵人 14:48 推荐）

- 地址：https://github.com/agentgateway/agentgateway （掌舵人原话给出）
- 相似：架构与我们相似，神经路由同功能原理；**我们搞数据、他们搞接口，功能不变**（14:49）。Apache-2.0、Rust、6,982 星（2026-12-22 抓取）。
- 架构器官 10 件（融 8 / 改后融 1 / 备查 1）：控制/数据面分离 xDS 增量（改后：D1 注册表增量）、Bind/Listener/Route/Backend/Policy 五件模型、策略分层挂载、CEL 策略语言（改后：表达式子集）、MCP 联邦多服务器一端点+工具名前缀防撞、tools/list 过滤看不见不能调、虚拟钥匙+预算网关持真钥匙、LLM 统一 OpenAI 口负载故障转移（改后：gw 已有）、A2A 能力发现（备查，矩阵社交自有）、OTel 全链路追踪。正本：`../agentgateway-study/AGENTGATEWAY-STUDY.md`。
- 权限器官 14 件（融 10 / 改后融 3 / 备查 1，14:57 深读代码结构）：挂载特异优先 Gateway<Listener<Route<RouteRule<Backend、四授权位（frontend.networkAuthorization→traffic.authorization→backend.authorization→backend.mcp.authorization）、认证先授权后、Allow/Require/Deny 三动作与合并语义、CEL 配置期预编译+请求期绑上下文、MCP 资源四型 Tool/Prompt/Resource/Task、tools/list 过滤+tools/call 拒绝双闸、调用方身份≠上游钥匙凭证分离、审计；改后融：CEL 取子集、extAuth 总线内优先、networkAuthorization 受 CF 边缘信号限；备查：K8s CRD 形态（我们 D1 注册表替代）。正本：`../agentgateway-permission-deep/AGENTGATEWAY-PERMISSION-DEEP.md` + organs.json。代码入口：`crates/agentgateway/src/http/authorization.rs`、`crates/agentgateway/src/mcp/rbac.rs`、`http/jwt.rs`、`cel/mod.rs`。
- 差异：K8s/Rust/VM 形态不取，CF 边缘总线不变；不整包、不抄代码、许可逐件核；首装首抓须掌舵人放行（LIUDI086）。

## 五、骨架实物清单（2026-12-22 15:03 实查目录）

栏目骨架目录 20 件（`../*-skeleton/`）：admin-superset、audit、auth、backup、brain-article、call-placeholder、chart、collab-chat、collection、data-sale、developer-ecosystem、erp、guanshi、health、junshi、matrix-social、membership-switch、notification、semantic-column、user-data-sovereignty。
注：目录数≠整枝；各件测试/保存态以各自目录实物为准，待主席串行入仓对版；插座生产接通 0/20。

## 六、防忘记的记录分层（怎样记，15:02 掌舵人问）

| 层 | 记什么 | 状态 |
|---|---|---|
| 1 本地正本（本件+index.json） | 主干方式、参考地址、借法裁定、骨架清单 | ✅ 本件已落，机读索引同目录 |
| 2 协同账本信 | 两席同口径、逐件裁定留痕 | 已有 CMD107–119 / LIUDI071–087；本件落成后发一封指针信（主席发） |
| 3 Skill 导航指针 | NAV-MAP 常驻生命线一行指针，正文落大项目施工格 | ⏳ 接近完美才定版写死，现只草案（04c2 已挂草案） |
| 4 脑内正本 | 开发方式正本文章原地登记+回读 | ⏳ embedding DEGRADED 阻，书办 177 闭合 0，恢复后主席亲写回读 |
| 5 AGENTS.md 指针 | 本地热缓存一行指针防新会话遗忘 | 建议主席加一行（本线不擅改规矩文件） |
| 6 入仓对版 | 骨架+本件入 second-brain 仓 docs/ 对版 | ⏳ 待主席串行窗，防两席版本漂移 |

原则：正本一处、指针多处；每层只挂指针不复制正文，防多份漂移；数字带日期/来源/口径。

## 七、接近完美判定（未达成）

判定条件（LIUDI082/CMD116）：矩阵骨架实测完成 + 至少两栏目骨架保存 + UI 统一接一次不动骨架 + 验收比达标。
现状：骨架目录 20 件已保存（本地），UI 统一接 0 次，阈值未实测，跨夜班/两席同版样本未跑满——**未接近完美，不定版、不写死 Skill**。

## 计数（真数）

主干方式 10 条｜多源完善 8 件｜GitHub 方案 10 件（融8/改后2）｜agentgateway 器官 10+14 件｜骨架目录 20 件｜记录分层 6 层（已落 1、已有留痕 1、待办 4）。
