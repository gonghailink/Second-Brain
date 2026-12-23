# S6 真功能证据：驾驶舱权限台（角色权限矩阵录入）2026-12-22

待指挥官验收，不自销账。本地样机，未部署，不接真鉴权、不改账号权限。

## 实物（驾驶舱 files/）
- 核心 `cockpit-permission-desk-core.mjs` 4,428B sha256 前缀 `2c872fb9`
- 界面节 `cockpit-permission-desk-section.html` 4,320B sha `cb33cd63`，已追加进驾驶舱 1 处（真录入框+生成矩阵/查判定两按钮，localStorage 留痕）
- 验证 `verify-cockpit-permission-desk.mjs` 2,416B sha `55cdeeb3`

## 真功能
- 逐行录入「角色,资源,动作,允许/拒绝」，动作白名单 读/写/删/管理/导出，中英文逗号容错、# 注释行。
- 矩阵生成：同格去重、冲突格按拒绝并逐名警告、通配允许警告。
- 有效判定：拒绝优先于允许（含通配）、未登记默认拒绝、保留域（钱/付款/凭证/账号/物理/删除/对外承诺/退款/定价）授予只判 gated 待 James 开闸、本台不生效。
- 凭证类字段整条拒；未知动作/效果、坏行、空录入全拒不垫数。

## 验证
- verify 实跑三遍均 **20 pass / 0 fail**（含记账前回读复跑）：冲突拒绝优先、默认拒绝、通配、保留域 gated、拒收 6 类。
- 追加前 `chair-pre-append-guard.mjs cockpit-permission-desk` pass exit 0；改前快照 `/tmp/s6-perm-bak/`。
- 深查驾驶舱 5,145,368B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。

## 边界
`productionReady=false`、`ruling=null`、`executed=false`；截图未做（装机须批准）。

待指挥官裁：动作集与保留域词表定版、矩阵与真鉴权（OAuth scope）接线方式、角色口径（管理员超集不设会员门如何落格）。
