# gw 引擎模块格式 v1（草案，2026-12-22 16:31 掌舵人令）

## 目标
所有引擎统一做成可导入 gw 总线的模块包。导入后 gw 自动生成 HTTP 路由、MCP 工具、权限过滤、执行账、驾驶舱节点；新增引擎不再手写入口、不再一引擎一 Worker。

## 模块包结构
```text
<engine-id>/
  module.json        # 清单，唯一导入面
  handler.ts         # builtin/workflow 节点实现；adapter 可无
  README.md          # 用途、证据、回滚
  test.mjs           # 本地验收样本
```

## module.json 必填
- `id`：全局唯一，小写连字符，如 `semantic`
- `version`：semver
- `kind`：`builtin | mcp_adapter | http_adapter | workflow | isolated`
- `runtime_tier`：`A_bus | B_isolated_execution | C_isolated_only`
- `entry`：`engine.method`
- `route`：`/engines/<id>/<method>`
- `tool`：`<id>__<method>`（MCP 工具名）
- `roles`：public/user/developer/vendor/team/admin，必须含 admin
- `input` / `output`：结构化字段，不许自由文本冒充
- `errors`：稳定错误码
- `timeout_ms` / `retry` / `idempotency`：执行纪律
- `cost`：d1_reads/d1_writes/model_hops/expected_daily_calls
- `capabilities`：最小能力，如 `d1:read:registry`、`r2:list:cold`；禁止 `*`
- `secrets`：只写 gw 钥匙引用名，永不写值
- `health`：探活入口与降级方式
- `evidence`：验收指标、证据格式、回滚方式
- workflow 另带 `nodes[]`；adapter 另带 `upstream_ref`（注册表引用，不带地址密钥明文）
- 危险动作另带 `approval=reserved` + `execution_mode=manual_approval`

## 导入流程
1. 写模块包 -> 2. 验收闸（结构/重复/权限/成本/模型跳/D1预算/危险动作/凭证键）-> 3. 注册表登记 -> 4. gw 生成 route+tool+node -> 5. 单模块试通 -> 6. 执行账与健康上驾驶舱 -> 7. 版本回滚保留上一版。

## 三层落位
A 总线内：轻量可信 builtin。B 总线路由隔离执行：adapter/workflow/重活。C 只登记受控接口：第三方代码、物理/钱/凭证/删除部署。
所有引擎都能进注册表；执行位置由 runtime_tier 决定。

## 全总线运行目标（掌舵人 2026-12-22 16:32）
自家引擎默认全部在总线内运行：代码模块编译进 gw，长任务切小步由总线队列/工作流续跑，有状态会话用总线 Durable Objects，模型与数据源只是总线调用的外部器官。隔离执行只作重活/危险活的防爆舱，仍归总线登记、调度、审计；物理手脚与任意第三方代码不进总线进程。

## 现状
试点 health/semantic/junshi 已按旧清单跑通；本格式 v1 是统一升级草案，未定版。20 栏目接口卡可机械转草案，但 roles/kind/cost/capabilities 必须逐件人工裁，不许自动猜成生产值。
