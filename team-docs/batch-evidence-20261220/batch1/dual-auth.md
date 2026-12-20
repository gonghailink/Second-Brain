# 双认证 token 面盘点（2026-12-20，五线一批第4线）

判定：待补。设计定版齐，生产面只开只读护栏，token 自助面未施工。

## 定版（来源标注）
- OAuth 对外标准主线（普通用户/APP/母体驾驶舱），token 降为开发者钥+备份，并入公共用户层供高级用户自生成；干线永不暴露。工具级 scope 只读起步，管理 scope 永不进公共层。施工序：自生成/吊销/轮换只存哈希 → 限速/配额/审计 → 邀请试点 → 开放。（memory/topics/brain-mother-and-engines.md:33，2026-12-15定版）
- 用户自加接口鉴权：OAuth 优先、Token 备选，钥匙只存用户层、平台只登记 keyRef，值永不进平台/聊天/文件/日志；只读默认、https/wss 强制。（docs/cockpit-charts-20261219/interface-protocol-design-2026-12-19.md）
- 鉴权与 OAuth 护栏、凭证保管、审计日志、应急一键全关属不可开关项。（docs/switch-audit-20261219）

## 现状实物
- OAuth 工具级 scope 只读护栏已生产开启（mcp:read 白名单五件）；母体 MCP 三件样机 14/14 本地未部署。（switch-audit-2026-12-19.md:15，转述层）
- 接口协议样机本地占位登记，未真拉数、未部署；生产须服务端按用户存钥匙引用+服务端拉数，前端校验不算鉴权。（interface-protocol-design 落地状态节）
- Web 会话与智能体 key 两套凭据互不通用为验收项。（PUBLIC_MCP_SECURITY_CHECKLIST.md:95）
- 内部面：成员令牌走 gw 总线、GitHub 出远门 classic token 带 workflow 权限、fine-grained 无 scope——内部凭证面与公共双认证面分离，未混用。（authority-and-credentials.md:26）

## 缺口清单
1. token 自生成/吊销/轮换（只存哈希）公共面：未施工，施工序第一件。
2. 限速/配额/审计 token 面：设计有，生产未验。
3. 平台圈一键关公共 MCP 面总开关：缺，建议入开关族。（switch-audit）
4. 用户层钥匙服务端存储+拉数：未部署，样机占位。
5. 写面/高配额/钱相关 scope：等掌舵人裁，保留域。
6. 公共面开放时点：掌舵人保留，未裁。

## 下一步施工单（序）
①token 自助面哈希存储样机+verify → ②限速配额审计接审计日志（账本仓非 D1）→ ③公共面总开关入开关族 → ④邀请试点（时点待裁）。
