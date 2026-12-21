# S6 真功能证据：驾驶舱设置台（2026-12-22，待指挥官验收，不自销账）

本地样机，未部署，不接真配置源、不改账号权限。

## 做成的功能
- 设置模式表 14 项（user 7 / admin 7）：主题/语言/每页条数/通知/声音/刷新秒数/星图密度/管理员全景/审计保留天数/通话预留开关（默认关）+ 保留域 4 项。
- 逐行 `key=value` 录入（中英文等号、# 注释）：类型强制（bool 中英文/number 整数与上下限/enum 白名单/string 长度），未知键、坏行、凭证类键、疑似凭证值整条拒收并点名行号与原因。
- 保留域闸：会员定价/付款绑定（money）、凭证轮换（credential）、对外承诺（commitment）只登记意图不生效，生效值恒默认，待 James 开闸；导出不含保留域。
- 与默认差异清单、重复键点名后值胜出、JSON 导出/导入往返（导入走同一校验）。
- 界面节真按钮（校验并应用/导出 JSON）+ localStorage 留痕，已追加进驾驶舱 1 处。

## 实物（驾驶舱 files/）
- 核心 `cockpit-settings-desk-core.mjs` 6,319B sha256 `1af37c5b`
- 界面节 `cockpit-settings-desk-section.html` 4,132B sha `8d69a573`
- 验证 `verify-cockpit-settings-desk.mjs` 3,359B sha `6c62a181`：实跑三遍均 29 pass / 0 fail（含记账后回读复跑）
- 快照 `~/.cache/s6-settings-bak/mothership-cockpit-slice.html`（/tmp 已满，按令用 home 缓存）

## 守卫深查
- 追加前 `chair-pre-append-guard.mjs cockpit-settings-desk <节脚本>` pass exit 0；内联脚本 `node --check` 过。
- 追加后深查一度重复 2（本节 `csd-` 前缀撞既有节），本节改 `csetd-` 前缀原位修复；复查驾驶舱 5,244,331B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、section 平衡。

## 边界照实
`productionReady=false`、`ruling=null`、`executed=false`；界面节内联 JS 为简化镜像，完整校验以核心为准；截图未做（装机须批准）。

## 待指挥官裁
设置项清单与默认值口径、user/admin 分域、与真配置源（gw/账号）接线方式、保留域开闸流程落点。
