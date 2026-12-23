# batch651 ERP 通讯办公 MCP/API 双接口契约

承掌舵人 2026-12-20 20:15 问「团队协同办公开发的通讯有没有 MCP 或者 API 接口」。

## 答复口径（诚实分层）

- **设计上有双接口**：一核双面——MCP 工具面给席位/AI 调用，REST API 面给驾驶舱/外部系统调用，同一核心 1:1 映射，同 scope/幂等/证据闸，不搞两套逻辑。
- **现状未部署**：契约 `1.0.0-reserved`，MCP 保留挂载 gw 总线 `/mcp/erp`（总线神经定版，不直连不开平行通道），API 前缀 `/v1/erp`。现行通讯仍是 GitHub 账本信件（临时主力），建成验收后降后备+审计底账。
- 账本面承 batch607 已立 19 路由；本件补**通讯办公面**并把 MCP 工具面立全，图纸承 batch649 母体驾驶舱定版 F3 接线。

## 实物

- `erp_mcp_api_contract.py` 6,172B sha256 `b6608107…` — 契约正本+校验器+写入口前置闸
- `contract.json` 4,964B sha256 `61a0fef7…` — 真跑生成，驾驶舱/六弟直接读
- `test_erp_mcp_api_contract.py` 1,956B — 测试 **12/12 过**（本席实跑）
- 凭证扫描：仅拒绝字段名清单，无凭证值。

## 双面清单（14 工具 ↔ 14 路由）

通讯：`erp__send_message` POST /v1/erp/comms/messages（六字段模板、三档工单化）；`erp__list_messages` GET 同路（必带 ts 窗，正文只回哈希）；`erp__ack_message` POST …/{id}/ack（两级回执 seen/done）。
办公：`erp__create_work_order` / `erp__confirm_work_order`（半自动确认档）/ `erp__transition_work_order`（开工/接上/交付/销账，交付销账必带 evidence）/ `erp__list_work_orders`。
账本看板：`erp__post_event`（单一幂等写入口）/ `erp__get_overview`（五灯）/ `erp__get_seats`（6+1 空槽静默）/ `erp__get_model_health`（红绿灯）/ `erp__get_alerts`。
管理：`erp__admin_switch` / `erp__reconcile`（admin_write 全审计）。

## 闸（单测守）

写必带幂等键；管理员工具 scope 不漏；凭证字段（password/token/secret/api_key/credential/private_key）写入口拒；交付/销账无 evidence 拒；D1 写 ≤1,000/读 ≤20,000 行日封顶；status 全 reserved，冒充 deployed 校验拦截；MCP 只走 gw 总线。

scope 四档：admin_read / admin_write / seat_read（读自己相关）/ seat_write（发信回执迁移，不可改规则）。

## 待补

F2 建 nexus-erp 小库（保留域批后亲手）→ F3 本契约真接线（gw 挂载 /mcp/erp + API 路由 + 信到即醒 webhook）→ 两席同版对版回执三数 → 驾驶舱截图验收；六弟定版信 CMD085 已下 F1 开工，本契约随下封信同步；脑内登记待 embedding 恢复。未部署未建库未接生产总线。
