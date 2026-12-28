# 驾驶舱双协议合一逻辑施工准备（2026-12-28 夜，S1）

图纸行：用户模型 OpenAI 兼容 + Claude 原生同框自动识别、一 Key 框、占位提示。
前置：接线核 `cockpit-dual-protocol-ui-wiring-audit-20261228.md`（baacd37a）判定待补，
欠接第 1 件「双份逻辑未合一」即本件施工对象。本件只备施工单，不改代码、不部署。
真数不变：sellable=0、charging=false、price=null、purchasable=false、facade_ready=false、三锁 0/19。

## 一、分叉对照（亲核实数，2026-12-28 夜）

| 面 | TS 核 `src/lib/cockpit-model-key-core.ts`（远端 1,941B，f8dc8420d） | Jarvis UI 内联 `setByoKey`（app.js:107-116，180,562B） | 合一裁定 |
|---|---|---|---|
| 协议判定 | `sk-ant-`→`claude-native`，余→`openai-compatible` | `sk-ant-`→`claude`，余→`openai-compatible` | 以核命名 `claude-native` 为准，UI 映射改名 |
| 长度闸 | <8 invalid，无上限 | 16–512，超界拒（return null） | 取严：16–512 进核，核补上限 |
| 字符闸 | 含空白 invalid（trim 后） | 非 `\x21-\x7e` 全拒（控制字符/全角/零宽） | 取严：UI 字符闸进核 |
| 空/非法 | `empty`/`invalid` 具名 verdict | 一律 return null 无具名 | 以核具名 verdict 为准 |
| 非字符串 | throw TypeError | return null | UI 边界先判类型，核 throw 保留给程序错误 |
| 掩码 | `••••`+尾 4 位 | 固定 `••••` 不露尾 | 取严：固定四点（尾 4 位是额外暴露面，无功能需要）→ 核改 |
| 占位 | 中英双占位常量 | placeholder 英文写死 | 以核占位常量为准，随语言一按钮切换 |
| 模型选择 | 无（核不管模型） | `dualprotoModels(config)`+`model_protocol_mismatch` 具名拒，`DUALPROTO_MODELS` 无配置源恒空 | 模型面留 UI 层，配置源另件补（欠接 2） |
| 状态/持久 | 纯函数无状态无存储 | `state.byoKey` 会话态、`sentToBus:false`、不持久化 | 保持：核纯判定，UI 持会话态，Key 永不上总线 |
| 闸门回显 | verdict 带 sellable=0/price=null/purchasable=false/facade_ready=false/deployed=false | 无 | 以核为准，UI 渲染读 verdict 不自算 |

## 二、合一契约（施工照此，不再双份）

1. **单一真相**：协议判定/长度/字符/掩码/占位只住 TS 核一处。UI `setByoKey` 删除内联判定，
   改为调核（构建期打包或同源 JS 移植件，移植须带核测试同跑，禁止手抄第二份）。
2. **核先改严再接**：核补 16–512 长度闸、`\x21-\x7e` 字符闸、掩码改固定 `••••`；
   现有 vitest 3/3 同步改期望（尾 4 位断言→固定四点）并加三例：15 位拒、513 位拒、全角/零宽拒。
3. **UI 只做三件事**：读输入→调核拿 verdict→按 verdict 渲染（协议名/掩码/具名错误文案走 i18n）；
   模型下拉与 `model_protocol_mismatch` 留 UI 层，模型清单配置源（欠接 2）与本件同轮或紧随。
4. **Key 纪律不变**：保存后输入框清空、只留掩码、sessionOnly 不持久化、`sentToBus:false`、
   不落日志不回显全值；真 Key 实测属凭证保留域，本件不碰。

## 三、施工步序（唯一操作人六弟，统一 UI 轮执行）

1. 拉齐本地 sb434 到远端头（避并行脏树，plumbing/干净 worktree），核两件在位回读。
2. 改核三处（长度/字符/掩码）+ 测试改期望加三例，vitest 全绿、scoped tsc exit 0。
3. UI `setByoKey` 换调核，删内联判定与旧掩码；`claude`→`claude-native` 全面改名（含 dualprotoModels 键）。
4. placeholder 接核中英常量随语言切换（欠接 3 同轮清）。
5. Jarvis 本地 verify 全跑（现 93/93 基线不退），grep 内联判定残留=0（`startsWith('sk-ant-')` 只许核一处）。
6. 推仓 plumbing 零删除清单核验、ls-remote 回读；部署与重拍另等窗口（欠接 5），不冒充上线。

## 四、验收数（主席验收照此）

- 核测试：原 3 例改后期望绿 + 新 3 例（15/513/全角零宽）绿；verdict 闸门五字段不变。
- 单一真相：全仓 `sk-ant-` 判定点=1（核），UI 无第二份长度/字符/掩码逻辑。
- UI 行为：空/短/含空格/全角具名拒文案在位；保存清框、掩码固定四点、清除在位。
- 不翻真数：sellable=0、facade_ready=false、未部署明标；真 Key 未验明标保留域。

## 五、卡点/谁动

- 施工本身无保留域，可夜线直接做；真 Key 双协议实测等掌舵人给票/授权（欠接 4）。
- 模型清单配置源（DUALPROTO_MODELS 谁供数）待指挥官定版，缺它模型恒 null 不冒充可选。
- 本地 sb434 落后远端，施工前先拉齐，勿在脏树上改。
