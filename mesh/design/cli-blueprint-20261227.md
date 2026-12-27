# CLI 图纸（2026-12-27 掌舵人定，六弟做主记录）

- 定位：CLI 挂总线做器官，不另起第五系统；驾驶舱给人，CLI 给开发者和别人的 AI。
- 仓库：总线仓 `gonghailink/octafuse-gateway`（mesh-v1），CLI 在 `packages/cli/`，备注 `packages/tool-engines/CLI-INTEGRATION.md`；引擎模块化在 gw 仓与 Second-Brain 仓；Freefall 私仓 `gonghailink/nexus-freefall-modules`；上游 `OctaFuse/octafuse-gateway` 无开发者 CLI。
- 权限：不单独收费、不单独设权限，吃现有会员等级和开关；总线问会员系统档位与开关，开了才放行。
- 档位：免费看目录试只读；入门自选 1 数据源只读；中级个人开发者自带数据源、按类型买数据接口；高级大额度、深数据、转售分成。
- 先只读：whoami/organs/usage；写操作先关。军师不卖，通话/矩阵预留关，sellable=0、charging=false。
- 已落：CLI 最小版 + 会员权限闸 + 同义绕过闸（gw a7516923 / 8423ee9d），单测过。
- 待做：总线侧 `/api/cli/*` 接会员判定、部署回读、生产导航「引擎器官」与 mesh-v1 对版。
