# batch581 管理端删除接口修复（带斜杠模型 id 删不掉）

判定：**根因定案、修复过（本地实跑 10/10）/ 部署待指挥官（生产时点保留域）**。

## 现象

掌舵人 2026-12-20 19:26 在 gw-admin 编辑模型 `google/notebooklm-bavi` 点「删除模型」，
弹 `Contact an administrator`，删不掉。截图「关联路由 0」证明非路由引用冲突（那会是 409）。

## 根因（一手复现）

- 前端 `deleteModel/fetchModelDetail/saveModel` 用 `encodeURIComponent(id)`，
  模型 id 本就是 `vendor/name`，到达后端为整段 `google%2Fnotebooklm-bavi`。
- 权限规则表 `packages/admin/lib/admin-permissions.ts` 匹配器拒绝参数段含 `%2F`/`%5C`：
  `(segment.startsWith(':') && path[i] && !/%(?:2f|5c)/i.test(path[i]))`
- 于是 `GET/PATCH/DELETE /admin/models/:id` 对一切带斜杠 id 无规则命中 → 兜底 deny
  → `admin-authorize.ts` 403 `Contact an administrator`。不止删除：查看详情、保存编辑同病，
  所有 `vendor/name` 模型（nvidia/*、google/* 等）全中招。
- 复现（真实模块、修前）：slash-id GET/PATCH/DELETE 全 `{"kind":"deny"}`，plain-id 正常。

## 修复

`admin-permissions.ts` 参数段只继续拒绝 `%5C`，放行 `%2F`，附中文注释说明：
规则由段数+字面段决定，参数内编码斜杠不能串到别的规则（字面多一段仍因段数不符 deny）；
`%5C` 无合法 id 用途，继续拒绝防下游路径规范化歧义。
Next 重写层 `rewriteToInternalAdminPath` 实测保留 `%2F` 不解码串段；Hono `:id` 解码后
`deleteModelService` 按原 id 查删（有路由引用仍 409，不变）。

同批：`admin-access-control.test.ts` 加 5 条回归断言（斜杠 id 读/改/删放行、
字面多段 deny、%5C deny）；`CHANGELOG.md` Unreleased 记一笔（仓规矩，不加 changeset）。

## 验证

- `verify.mts` 对真实模块断言 **10/10 PASS**（含小写 %2f、nvidia 斜杠 id、普通 id 不回归、
  字面多段/%5C/未注册仍 deny、import/catalog 不回归）。本地 node_modules 残缺
  （tsx/tsc 链接断），用 Node 原生 TS + `@/` 别名钩子（loader.mjs/register.mjs）实跑。
- 仓规矩 `npm run typecheck:admin` 已试：`tsc: not found`（依赖未装），**未冒充过**；
  改动为单行正则+注释+测试断言，部署前 CI/装依赖后须补跑 typecheck 与 admin 单测。
- 改前快照两件同目录可回滚；`fix.patch` 3,319B（3 文件 +21/-1）。

## 待补

- 部署 admin 后掌舵人界面删任意带斜杠模型验收（本件未部署、未动生产数据；
  `notebooklm-bavi` 行删除由并行线处置）。
- typecheck:admin + admin 单测全量（依赖装齐或 CI）。
