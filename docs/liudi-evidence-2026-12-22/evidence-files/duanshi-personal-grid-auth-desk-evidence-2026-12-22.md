# 军师个人格授权台真功能证据（2026-12-22，S1，待指挥官验收，不自销账）

本地样机，未部署、不接真源、无真用户数据。James 独立轨 J1，只做台不代裁，终裁归 James。

## 做成的功能
- 四档状态机：默认关／仅公开档／本人授权档／本人授权+案例回流档，承授权方案件 `AUTH_TIERS`/`evaluateConsent` 同口径。
- 授予/升档：须本人逐项（用途、范围材料、授予与到期时间写死）；第三方代授、缺用途、缺范围、未知材料、到期不晚于授予、售卖/凭证类字段整条拒。
- 档位切换：降档（含关）随时可切，超档的已授材料逐名失效标记；升档无授予记录拒，须走授予。
- 撤销标记：回默认关、`revokedAt` 标记、所靠材料全失效；原授予登记保留不删不改；重复撤销、无授予撤销拒。
- 现状判定：过期自动判 `expired` 材料失效（只判定不改登记）；范围外材料待补；公开档结论封顶降档草稿。
- 界面节真按钮（授予/切换/撤销）+ localStorage 留痕，已追加进驾驶舱 1 处。

## 实物
- 核心 `duanshi-personal-grid-auth-desk-core.mjs` 6,013B sha256 `2f95bab8`
- 验证 `verify-duanshi-personal-grid-auth-desk.mjs` 3,835B sha `e66339b8`：实跑两遍均 **26 pass / 0 fail**；回归授权方案 verify 24/0 未破
- 界面节 `duanshi-personal-grid-auth-desk-section.html` 2,866B sha `2028fa3d`
- 守卫 `chair-pre-append-guard.mjs duanshi-personal-grid-auth-desk` pass exit 0；深查驾驶舱 5,113,404B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、section 2865/2865 平衡。改前快照 `/tmp/s1-pgad-bak/`

## 边界照实
`ruling=null`、`amount=null`、`strategistApiForSale=false`（军师 API 不外卖）、
`rawDataForSale=false`、`rawDataLeavesSubjectLayer=false`（个人原始永不出售不出层）、
`executed=false`、`productionReady=false`、`selfClosed=false`；截图未做（装机须批准）。

待裁：授权分档取舍与真源接线时点归 James（J1 独立轨）；指挥官验收本台口径。
