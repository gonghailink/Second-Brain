# 真鉴权接线稿（五线二十七批第3线，2026-12-20）

判定：待补。接线图齐，生产未接；公共面开放时点属掌舵人保留，未裁不开。

## 要换掉的占位（实查）
- cockpit-pref 样机 `X-User-Id`/`X-Role` 头自报身份（batch12/cockpit-pref/cockpit_pref.py:159），谁都能冒充管理员——只许本地样机，进生产前必须换真鉴权。
- switch-family/matrix-switch/user-data-save 等样机 actor 参数同理：调用方自报，生产由鉴权层注入，业务代码不许信请求体里的身份字段。

## 定版口径（来源：batch1/dual-auth.md）
- OAuth 对外标准主线（普通用户/APP/驾驶舱）；token 降开发者钥+备份，公共用户层自生成、只存哈希（batch15/dual-auth-token 样机）。
- 工具级 scope 只读起步，管理 scope 永不进公共层；干线（gw 总线）永不暴露，公共面只见公共层入口。
- 用户自加接口钥匙只存用户层，平台只登记 keyRef，值永不进平台/聊天/文件/日志；只读默认、https/wss 强制。
- 鉴权护栏/凭证保管/审计/应急一键全关为不可开关项；平台圈总开关关公共面（batch13/switch-family 已含母体 MCP 公共面开关）。

## 接线图（三面分离）
1. **会话面**（驾驶舱 Web）：OAuth 授权码+PKCE 登录 → 服务端会话（httpOnly+Secure+SameSite cookie，短命 access+轮换 refresh）→ 鉴权中间件解析出 `principal{user_id, role, scopes}` 注入请求上下文；业务层只读 principal，删除一切 X-User-Id/X-Role 头信任。
2. **开发者面**（API/MCP 公共层）：Bearer token → 查哈希表（dual-auth-token 模型：生成/吊销/轮换只存哈希）→ scope 校验（mcp:read 白名单起步）→ 限速/配额 → 审计落账本仓（非 D1，省写入额度）。
3. **内部面**（两席/引擎）：成员令牌走 gw 总线，与公共面物理分离、互不通用（Web 会话≠智能体 key，PUBLIC_MCP_SECURITY_CHECKLIST 验收项）；内部凭证永不下放公共层。

## 注入点清单（逐样机换线）
| 样机 | 现占位 | 换线 |
|---|---|---|
| cockpit-pref | X-User-Id/X-Role 头 | principal.user_id==路径 user；管理员同路读自己、读他人 403 不变 |
| switch-family | actor 参数 | 平台圈开关须 principal.role=platform；会员开关查订阅态不查自报 |
| matrix-switch | 三圈 actor | 厂商审核态/用户付费态由服务端记录判定 |
| user-data-save | actor==owner | owner=principal.user_id；口令派生不变，平台仍只见密文 |
| ban-appeal/service | 工单 actor | human_final 须 principal.role=human_staff，AI 令牌无此 scope |

## 施工序与验收
①鉴权中间件+principal 注入（会话面）→ ②token 哈希表生产化+scope/限速/配额/审计 → ③五样机逐个换注入点、删占位头（grep X-User-Id 归零为证）→ ④负测：伪造头/过期 token/吊销 token/越 scope/管理员读他人全拒 → ⑤邀请试点（时点待裁）。
验收五证：中间件代码+负测全过、占位 grep 归零、审计账本有行、总开关一键关公共面实测、D1 读写预算先算（鉴权查表走缓存/KV，防读爆）。
保留域：写面/高配额/钱相关 scope、公共面开放时点——掌舵人裁。
