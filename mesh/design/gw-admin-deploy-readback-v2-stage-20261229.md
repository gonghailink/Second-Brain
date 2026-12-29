# gw admin 部署包核查 + 回读矩阵 v2 stage（2026-12-29 S5 真活，本地攒批）

判定：待补——部署包四件亲读核查毕、回读矩阵缺口已补施工自测绿，**admin 未部署、Worker 名/域/版本模式/错密策略仍待指挥官具名**。推仓与 CF 更新归指挥官，窗口白天 12:00–20:00；不推仓、不部署、不读凭证值、不自销账。承部署包 `gw-admin-deploy-package-20261229.md`（3,396B）+ 回读矩阵 stage（3,040B，脚本 9,685B 16 行）+ 对版 stage（4,372B，核 8,478B）+ 供给 stage（4,109B，核 14,832B）。

## 今晨实况亲核（与部署包同数，无漂移）

- gw 仓 `mesh-v1` HEAD `6f371aeb`，工作树仍脏（admin/core 多件暂存改动 + `.wrangler-out/` 未跟踪）——脏树不得部署，冻结干净快照仍是部署前闸第 1 项。
- `deploy:admin` 链与 `typecheck:admin` 在根 package.json 在位；admin `scripts/` 现有四件、无回读脚本（stage 未入仓属实）。
- 路由面亲核：`app/api/auth/{check,login,logout}` + `app/api/admin/[...path]` catch-all 在位；`ADMIN_USERNAME` 是 wrangler var（模板值 admin），`ADMIN_PASSWORD` 走 Secret——部署包只提 secret 存在性无误，但下条变量部署包未具名。

## 核查发现的缺口（逐项具名）

1. **Secure cookie 默认关**：源码 `resolveCookieSecure()` 仅 `ADMIN_COOKIE_SECURE=1/true/yes/on` 时开，默认关；部署包 env 清单未提此变量。生产 https 域漏设则 session cookie 无 Secure。→ 矩阵 v2 A7 增核：https 基址无 Secure 具名 FAIL 并提示漏变量；指挥官部署时须把 `ADMIN_COOKIE_SECURE` 加入实例变量清单（值非凭证、只查存在）。
2. **错密 429 误报**：登录锁定/忙时回 429 `ADMIN_LOGIN_LOCKED`/`ADMIN_LOGIN_BUSY`，旧矩阵 A3 只认 401 会误报 FAIL 触发误回滚。→ v2 A3 认 401 或 429 锁定/忙（仍须不发 session）。
3. **A7 未核 SameSite**：源码恒设 `sameSite='strict'`，旧矩阵只核 httpOnly。→ v2 A7 增核 SameSite=Strict。
4. **伪造 session 无行**：旧矩阵只有未登录与登出后旧 session，无伪造 token 行。→ v2 新增 A12 伪造 session 读 config 须 401（无凭证模式亦跑）。
5. **登出幂等/方法闸无行**：源码无 token 登出亦 200；登录仅 POST 路由。→ v2 新增 A13 无 session 登出 200、A14 GET 登录 405 且不发 session。

## 实物

- stage 脚本 v2：`push-stage-s5-admin-readback-v2/scripts/admin-readback-matrix.mjs`，12,812B，md5 `20e71d0e…`，零依赖 Node，**19 行（A1–A14+P1–P5）超集取代旧 16 行版，只推 v2**。建议目标路径同旧：gw 仓 `packages/admin/scripts/admin-readback-matrix.mjs`，推前远端重对齐。
- **连带陈旧具名**：对版核与供给核钉死旧脚本 9,685B `0f25fde0…` 与矩阵恰 16 行集合——v2 落地后两核的 stage 钉/行集合即陈旧，须随届时现行版重钉（脚本字节/md5 + 19 行集合）才可喂供给，不拿旧钉冒充对版。本轮未改两核（避免无裁定改判定面），只亲跑确认现状。

## 验证（亲跑）

- `node --check` 绿；`--selftest` 全链 **19/19 PASS**（含错密/登录/登出/伪造/幂等/方法闸/proxy），无凭证模式 PASS=8、SKIP=7、FAIL=0（A12–A14 无凭证亦跑），错密遇锁定 stub A3 429 PASS 不误报；SKIP 不冒充过。
- 对版核+供给核临时落 sb434 vitest **16/16 绿**（各 8/8），临时副本已删无残留；未跑全量 tsc 不冒充全绿。合成 stub 不冒充生产回读。

## 卡点 / 交指挥官

1. 具名四件不变：生产 Worker 名、自定义域有/无、版本模式（align_proxy / frozen_head）、错密行策略；实例变量清单增 `ADMIN_COOKIE_SECURE`（https 域必设）。
2. 对版/供给两核重钉 v2 脚本与 19 行集合（随裁定同批），供给 0/4 面不变；冻结快照双绿+dry-run 后喂核，blocker 清零才呈部署。
3. 白天窗口指挥官部署 → 矩阵 v2 先无凭证（A1/A2/A4–A6/A12–A14+P1–P5）后环境凭证全链 → FAIL 按回滚件回滚 → 异席抽查销账，六弟不自销。
4. 硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false；admin 上线与本矩阵均不翻任何真数。

目标路径：`mesh/design/gw-admin-deploy-readback-v2-stage-20261229.md`，随夜批交指挥官统一推；stage 脚本 v2 随批同交、旧 16 行版勿再推。
