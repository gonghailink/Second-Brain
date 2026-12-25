# freefall 模块注册表真样本证据
判定：过（本地真样本六标准全过，非定版、非装机、非接 gw 生产）。
承接：掌舵人 2026-12-25 13:25 引擎模块导入同制——freefall 移植+编程模块化导入总线，不整包吞；trial-dryrun 15/15、bus-adapter 29/29。
拆分：六器官模块注册——freefall.mcp_face / safety_gate / mode_controller / executor_edge / decision_lane / stop_channel，源 github.com/walidboulanouar/freefall、MIT、v0.3.0，落位全 edge，九 MCP 工具恰好各归一模块，默认 disabled。
实物：registry.py 12290B sha256 30c61cd8…5919；registry-manifest.json 3864B；probe.py 8905B；propose.md 1795B（判定跑前写死）。
实数：probe.py 20/20 ALL PASS，独立读回 verify_readback.py 13/13 ALL PASS（复跑幂等）。
覆盖：导入校验拒绝（缺字段/未知许可证 GPL/凭证权限/帧入总线/执行器落 gw/重复工具认领/重复开关/未知工具/缺依赖/重复 id 冲突/依赖环，拒绝时注册表逐字节不变）；依赖启用顺序；禁用守卫（安全闸有启用依赖者拒、停止通道不可禁用）；原子批量导入全有或全无；快照回滚逐字节复原；同清单重复导入幂等；健康 degraded 阻 act 模块启用、stop 豁免；导出清单规范 JSON+sha256；审计哈希链验真+篡改检出、无凭证/帧/typed 原文。
诚实边界：只本地合同面，未装 freefall、未连用户机、未接 gw 生产总线、未碰凭证、无真屏幕帧；模块清单为团队拆分登记（锚点引 trial 审计件），非上游自带模块表；真疗效须端侧自装配对+两席互验+六弟盲测安全闸后定版。price=null sellable=0 真数未翻 未部署。
入仓建议 executor/skill/freefall-module-registry-evidence.md（主席亲推）。
