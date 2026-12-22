# 引擎试点入 gw 最小施工包（半枝，未部署）

真数：模块 3（health builtin / semantic mcp_adapter / junshi workflow），路由 3，MCP工具 3，gw文件动作 9（new5/edit3/no_change1）。
现行接入点实查：app.ts 静态 app.route('/v1/tools/*') 与 '/mcp'；tool-engines exports 4 子路径；MCP aggregate localTools 已支持进程内 definitions+call（Mesh 在用），引擎工具可同路并入，不改 aggregate。
注册表生成：modules.json -> manifest.ts 常量 -> router 注册校验(id/route/tool唯一,handler齐) -> routes/tools/cockpitNodes 派生；新增模块只改清单+handler。
路由面：POST /engines/health/check、/engines/semantic/search、/engines/junshi/assess；GET /engines 出注册表+cockpitNodes。
MCP面：tools/list 经 localTools.definitions 并入 health__check/semantic__search/junshi__assess；tools/call 经 localTools.call 分发；Pinky 开时按 clearance 过滤。
测试闸：manifest 3模块唯一；public 只见 health；user 见 health+semantic；team 见3；route与tool同果；workflow trace 2节点；ledger hash链 verify；未知模块404/越权403。
部署闸：typecheck；unit tests；bundle size；D1写预算(junshi 1写/次)；Pinky registry登记；主席注gw钥匙单栏目试通；部署裁定保留域。未部署、未碰凭证、生产 gw 0/20 不变。
