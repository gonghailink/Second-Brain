# 双认证 token 面样机（五线十五批第2线，2026-12-20）

补 batch1/dual-auth.md 缺口①②③：token 自生成/吊销/轮换只存哈希、限速/配额/审计、平台圈公共面总开关。

- `dual_auth_token.py`：OAuth 主线占位验证 + token 开发者钥面；只读 scope 白名单（mcp:read/brain:read/charts:read），管理/写/钱 scope 发证即拒；明文仅生成瞬间返回一次，存储/审计/列表只有 SHA-256 哈希与前缀；轮换旧钥即死带血缘；owner 隔离；Web 会话凭据（nxs_）与 API key（nxk_）互不通用；限速窗口+日配额 429；平台总开关一键关双面，非平台角色 403；审计只记 id/动作。
- `test_dual_auth_token.py`：22 项全过（实跑 exit=0）。

判定：样机过。待补：真 OAuth 验签接线、服务端持久化（D1 化前算读写预算）、审计落账本仓、用户层钥匙服务端存储+拉数、写面/高配额 scope 与公共面开放时点属掌舵人保留，未部署未接生产总线。
