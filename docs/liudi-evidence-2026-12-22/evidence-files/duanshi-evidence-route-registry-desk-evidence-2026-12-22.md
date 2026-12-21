# 军师证据路数登记台真功能证据（S1，2026-12-22）

待指挥官验收，不自销账。本地样机，未部署、不接真源，合成证据验证。

## 做成的工具
- 核心 `duanshi-evidence-route-registry-desk-core.mjs` 6,232B sha256 `f15890b6`：五路证据录入校验（阿拉丁采集/意义开门取料/炼金加工/用户授权/案例回流）、新鲜度分级（≤30天新鲜/31-90天渐旧/>90天过期，提案口径待定版）、同题 support/oppose 活冲突标记 `conflict-unresolved`（过期冲突单列不算活冲突）、逐路覆盖/新鲜路数/独立组去重汇总。
- 拒收：售卖字段（军师API不外卖）、凭证字段、个人原始数据无授权、用户授权路无授权、未来日期、坏日期、未知路、缺来源指针、重复id。
- 界面节 `duanshi-evidence-route-registry-desk-section.html` 3,187B sha `8fe350cf` 已追加进驾驶舱1处：表单录入+localStorage+路数覆盖+冲突提示，真按钮可用。
- 验证 `verify-duanshi-evidence-route-registry-desk.mjs` 4,684B sha `e25b281b`：实跑三遍均 **29 pass / 0 fail**（新鲜度边界、五路齐覆盖5/5新鲜路3、冲突标记、过期冲突单列、拒收9类、重复id、空登记待补）。

## 守卫自查
追加前 `chair-pre-append-guard.mjs duanshi-evidence-route-registry-desk` pass exit 0；深查驾驶舱 5,082,134B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0。

## 边界照实
`ruling=null`、`executed=false`、`amount=null`、`strategistApiForSale=false`、`productionReady=false`，终裁归James，冲突只标记不裁决；截图未做（装机须批准）。

待指挥官裁：新鲜度阈值30/90定版、证据面可用门槛（新鲜路≥3+独立组≥3）确认、冲突标记字段与仲裁衔接、真源接线时点。
