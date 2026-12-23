# 引擎试点驾驶舱节点样本（本地，未部署）

基于 `engine-module-pilot` 的 `cockpitNodes(role)` 输出 + 执行账（ledger），派生驾驶舱节点数据与活线状态样本。只本地实物测试，不部署、不接生产 UI、不冒充整枝。

## 真数明数（实跑）

- 节点 3：health（builtin）/ semantic（mcp_adapter）/ junshi（workflow，子节点 alchemy.collect → verdict.gate）
- 角色过滤：public 1（health）/ user 2（health, semantic）/ team 3 / admin 3
- 管理员超集：admin_missing = []，superset_ok = true（管理员见全部公共节点，无功能倒挂）
- 执行账：4 条（ok 3 / denied 1 / failed 0），哈希链 verify = true，head `23e9e858…`
- 活线状态（由账本派生）：health runs1 flowing/green；semantic runs1 flowing/green；junshi runs2（ok1+denied1）flowing/green + amber_marker（有拒绝史）
- 边 1 条：alchemy.collect → verdict.gate（parent junshi，flowing/green），仅来自 manifest 声明的子节点，样本拓扑非生产接线
- 未跑时 idle/grey 已测；deployed = 0

## 实物

- `cockpit_nodes.mjs` 4,307B sha `efeb4fe4`：buildRouter/runSample/liveState/cockpitView/adminSuperset/ledgerSummary
- `test_cockpit_nodes.mjs` 2,314B sha `2ac68903`：断言角色计数/超集/账本真数/活线/边/idle，PASS
- `live-result.json` 2,069B sha `e826ebb0`：实跑输出

复跑：`node test_cockpit_nodes.mjs && node cockpit_nodes.mjs`

## 诚实边界

本地样本半枝：handler 为试点替身（semantic keyword_fallback 明标、junshi verdict 待补），不是生产引擎接通、不是 UI 上线、未入仓对版、未入 Skill 定版、未入脑（embedding 阻）。下一步：节点数据接 UI 后端注入面（cockpit-ui-backends）逐栏目上屏，仍待部署裁定。
