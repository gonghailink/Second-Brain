# 生产接通十八（2026-12-22 实跑）

**真数明数：auth SOCK-01 接仓内 20 张接口卡 + 总线角色栏目集真数，只读跑通。此前已实证落地 17 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/notification/guanshi/admin-superset/semantic/developer-ecosystem/membership-switch/erp/user-data-sovereignty），本件落地计 18/20；未接通剩 matrix-social、call-placeholder 两件。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- 骨架 `auth-skeleton/auth_skeleton.py` 不动骨，register/login/issue_token/authorize/grant_role/freeze/revoke/logout 原样调用；
- 真数源：仓内 `docs/skeleton/*-skeleton/interface-card.json` 20 张（id 唯一 20/20，auth 卡声明错误码 15）+ 总线 `ROLE_COLUMNS`（admin/team 全 20、user 9、public 3）；
- 测试账号口令进程内随机生成，不输出、不落盘；不接真实 OAuth/账号/凭证。

## 实跑明数（live-result.json）
- 自助注册 user/developer/vendor 3/3，OAuth 登录通；plus 别名重复注册拒 `EMAIL_ALREADY_REGISTERED`（一邮箱一账号）；
- admin/team 自助注册拒 `ROLE_NOT_SELF_SERVE` 2/2；
- 只读令牌 read 通、write_own 拒；管理 scope 四件（manage/admin/credentials/gw）：签发拒 `MANAGEMENT_SCOPE_NOT_PUBLIC` 4/4、普通会话拒 `PERMISSION_DENIED` 4/4、令牌拒 `NO_SESSION` 4/4（实测拒码与会话不同，如实记录）；
- 非管理员 grant_role/freeze 均拒；**真缺口：骨架无初始 admin 播种路径，grant_role 需已有 admin，首个 admin 怎样产生未定**；
- 坏口令拒、吊销令牌拒、登出会话失效，audit 8 条；test_adapter.py PASS 12/12，可复跑。

## 诚实边界
接通 = 真接口卡/角色集进骨架跑通注册/会话/令牌/管理面闸（数据面半枝），不是部署、不是 UI 上线、不是真实 OAuth 接通、不是整枝。未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
