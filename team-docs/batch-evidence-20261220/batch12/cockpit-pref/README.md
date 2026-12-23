# 驾驶舱偏好服务端样机 (batch12 第3线, 2026-12-20)

补 cockpit-acceptance 缺口5「偏好、权限全本地占位」: 偏好从
localStorage 占位升级为服务端存取样机, 未部署。

## 口径对齐
- 线图两类: `mother_basic` (母体基础) / `my_data` (我的数据) 两区独立偏好与排序
- 十二图自选: line/bar/donut/scatter/heatmap/kline/radar/sankey/map/network/calendar/funnel (与 batch11 cockpit-12charts id 一致), 非枚举图型拒绝
- 偏好服务端记忆: 按 user_id 隔离存储, JSON 原子落盘, 重开恢复
- 管理员超集·亲用同路: 管理员走同一 `/prefs/{self}` 接口; 数据主权: 管理员读他人偏好 403
- 用户钥匙不进偏好: secret-like 指标名拒绝入存
- 并发: revision 乐观锁, 过期写 409 冲突须重读 (防多端覆盖)

## 接口 (样机路由, 不开 socket)
- `GET /prefs/{user_id}` 头 `X-User-Id` 必须与路径一致, 否则 401/403
- `PUT /prefs/{user_id}` body `{prefs, expected_revision}`, 冲突 409, 非法 400

## 测试
`python3 -m unittest test_cockpit_pref -v` — 13/13 过:
默认偏好、两区写入重开恢复、十二图全接受、非法图/区拒绝、
用户隔离、乐观锁冲突、secret 拒绝、重置一区保另一区、
order 去重、GET/PUT 往返、401、管理员 403/同路 200、409/400。

## 判定与待补
判定: 样机过。待补: 真鉴权 (现 X-User-Id 占位校验)、
生产存储 D1 化前先算读写预算、与母体 MCP 生产时点一并排、
前端接线替换 localStorage (batch11 页)、偏好变更审计留痕。
