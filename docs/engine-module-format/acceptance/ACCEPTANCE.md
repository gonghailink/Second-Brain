# 引擎模块导入验收闸

基于 `../engine-module-pilot/` 三模块试点（health / semantic / junshi），补本地导入验收。只做本地实物与测试：不部署、不碰凭证、不接生产 gw。

## 真数明数

- 试点模块：3；路由：3；工具：3；已登记 handler：5（3 entry + 2 workflow node）。
- 试点清单判定：`pass_with_warnings`；硬错误 0；警告 3，均为 `daily_calls_undeclared`。
- 单次成本合计：D1 reads 71、D1 writes 1、最大 model_hops 1。
- 验收测试：31/31 PASS（2 个通过样本、27 个拒绝样本、1 个保留域人工批准通过样本、1 个抛错码样本）。
- 日预算投影：未完整（试点未声明 `expected_daily_calls`），所以投影值 0 只表示未申报，不表示真实日耗为 0。

## 判定表

| 闸 | 判定 | 规则 | 拒绝码示例 |
|---|---|---|---|
| 清单结构 | 必过 | version=1、modules 非空、必填字段齐、id/semver/kind/entry/route/tool 命名空间正确、input 为对象、output 非空且不重复 | `bad_manifest_version` / `missing_cost` / `bad_route` |
| 重复 | 必过 | id、route、tool、entry 全局唯一；workflow node 与 output、roles 不重复 | `duplicate_id` / `duplicate_route` / `duplicate_tool` / `duplicate_entry` |
| handler | 必过 | entry 与 workflow 每个 node 都必须已登记；workflow 必须有 nodes；非 workflow 不得带 nodes | `missing_handler` / `missing_node_handler` |
| 权限 | 必过 | roles 非空且只许 public/user/developer/vendor/team/admin；管理员超集，每模块必须含 admin；public 必须只读（d1_writes=0） | `unknown_role` / `admin_missing` / `public_write_forbidden` |
| 成本 | 必过 | cost 三键为非负整数；timeout 100..120000ms；retry 0..3 | `bad_cost_d1_reads` / `bad_timeout` / `bad_retry` |
| 模型跳 | 必过 | `model_hops <= 3`，防模型串连变慢与漂移 | `model_hops_exceeded` |
| D1 单次预算 | 必过 | reads/call <= 100000；writes/call <= 1000 | `d1_reads_per_call_exceeded` / `d1_writes_per_call_exceeded` |
| D1 日预算 | 必过/警告 | 声明 `expected_daily_calls` 后投影：writes/day >70000 警告、>90000 拒绝；reads/day >4000000 警告、>5000000 拒绝；未声明只警告且投影标 incomplete | `d1_write_day_budget_exceeded` / `daily_calls_undeclared` |
| 危险动作 | 必过 | deploy/delete/freeze/trade/payment/set_tier/credential/rotate_key/grant_admin/gw_admin 等危险面，必须 `approval=reserved` + `execution_mode=manual_approval`，且不得暴露 public/user/developer/vendor | `dangerous_action_unapproved` / `dangerous_action_exposed` |
| 凭证 | 必过 | 清单内出现 api_key/token/secret/password/private_key/authorization 等键名直接拒绝；模块只引用 gw 钥匙名，不带值 | `secret_in_manifest` |

## 判定口径

- `pass`：硬错误 0、警告 0，可导入。
- `pass_with_warnings`：硬错误 0、警告 >0，可导入但警告必须上判定表；当前试点属此类，缺的是日调用量声明。
- `reject`：任一硬错误 >0，整包拒绝导入，不做部分导入，避免路由表半新半旧。

## 实物

- `acceptance.mjs`：`validateEngineManifest()` + `assertImportable()`，稳定拒绝码。
- `test-acceptance.mjs`：31 个本地样本，覆盖清单、重复、缺 handler、权限、成本、模型跳、D1 预算、危险动作、凭证键。
- `run-acceptance.mjs`：读取试点 `modules.json` 生成 `live-result.json`。
- `live-result.json`：试点实跑结果。

## 诚实边界

本地验收闸半枝：未部署、未入生产 gw、未接 D1 实耗回读、未做运行时超时/重试执行器、未入 Skill 定版、未入脑。下一步真缺口：给三模块补 `expected_daily_calls` 后重跑到 `pass`，再把闸接进 gw 模块注册表导入路径（主席亲注钥匙与部署另行裁定）。
