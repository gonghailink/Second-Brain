# 驾驶舱双协议 UI 接线核（2026-12-28 22:2x CST，S1 只读）

图纸行：用户模型 OpenAI 兼容 + Claude 原生同框自动识别、占位提示、一 Key 框。
判定：**待补**——UI 有内联接线，但与 TS 核双份逻辑、模型选择未接、真 Key 未验、未部署，不称接线完成。
真数不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19。

## 已在位（亲核实数）
- TS 核远端在位：`src/lib/cockpit-model-key-core.ts` 1,941B（gh api 回读），测试件 1,284B；f8dc8420d 落仓、vitest 3/3（前报）。
- Jarvis UI 内联接线在位（`mesh/design/cockpit-jarvis-latest-20261227/`，app.js 180,562B）：
  - `keyBtn` → keyBox 面板；`keyInput` type=password、autocomplete=off、placeholder="Claude / OpenAI-compatible key"。
  - `setByoKey`（app.js:107-116）：`sk-ant-` 前缀判 claude、其余 openai-compatible；长度 16–512、控制字符拒；保存后输入框清空；masked 固定 `••••` 不回显；`sentToBus:false`、sessionOnly 不持久化。
  - `keyClear` 清除在位；模型协议不匹配具名拒 `model_protocol_mismatch`。

## 具名欠接（谁动）
1. **双份逻辑未合一**：UI 内联 `setByoKey` 与 TS 核 `cockpit-model-key-core` 并行，口径已分叉（UI masked 固定四点 vs 核掩码末 4 位；UI 最短 16 vs 核另定）。统一 UI 轮须以核为单一真相，UI 只调核。→ 六弟（统一 UI 轮）
2. **模型选择未接**：`keyModel` 下拉从未填充选项（app.js 仅保存时读 value）；`DUALPROTO_MODELS` 全仓 UI 面无定义，models 恒空，用户选不了模型、model 恒 null。→ 六弟
3. **占位提示未 i18n**：placeholder 英文写死，未接核的中英占位、未随语言一按钮切换。→ 六弟
4. **真 Key 端到端未验**：两协议均无真 Key 实测（凭证保留域）；`sentToBus:false` 即 Key 只留会话、未接任何模型调用面，填了也不能对话。→ 掌舵人给票/授权后六弟验
5. **未部署无生产证据**：Jarvis 本地 93/93 未部署，旧截图已陈旧（evidence 与实盘字节不符，前核具名）；facade_ready=false。→ 部署窗口+重拍
6. **本地落后**：本席 sb434 无 TS 核两件（落后远端 main a19ed332），本地核查须以远端为准。→ 拉齐（避并行脏树）

## 接线顺序建议
合一逻辑（UI 调核）→ 填 keyModel 选项+DUALPROTO_MODELS 配置源 → placeholder i18n → 真 Key 双协议实测（保留域放行）→ 部署+1440/手机宽重拍 → 主席验收销账。
