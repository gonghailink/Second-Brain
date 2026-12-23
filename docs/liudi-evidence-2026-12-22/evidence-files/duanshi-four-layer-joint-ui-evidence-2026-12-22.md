# 军师四层合判界面真功能证据（S1 改向停预备循环，2026-12-22）

待指挥官验收，不自销账。本地样机，未部署、未接真源、未走总线。

## 做了什么（真功能，非预备/方案件）
驾驶舱新增「军师四层合判」界面节：个人／普通公司／上市公司／国家四层各填主题、信号（稳/紧/弱）、独立证据路数（0-5）、新鲜天数、冲突勾选，个人层另选授权范围（公开面/已授权）；点「四层合判」当场出逐层判定、传导拖累（国家→上市→普通→个人）、合判结论；「保存输入」存本机 localStorage，刷新自动回填，上次合判结果亦存本机。

判定口径：可入合判须至少2路独立证据、证据90天内、信号非弱；个人无授权整层挡（待补-授权缺失，不默认公开）；任一层冲突→待补-冲突未裁、不出行动草稿；四层全可入合判才出「四层可合判-草稿」行动草稿，终裁归 James，未执行；偏紧层带风险标注。

## 实物
- 核心 `duanshi-four-layer-joint-ui-core.mjs` 5,379B sha256 前缀 `fba8f237`
- 界面节 `duanshi-four-layer-joint-ui-section.html` 5,866B sha 前缀 `bdb05447`，已追加进驾驶舱 1 处
- 验证 `verify-duanshi-four-layer-joint-ui.mjs` 3,956B sha 前缀 `78090c34`：实跑两遍 **9 pass / 0 fail**（全齐合判/个人无授权挡/国家拖累传导/上市冲突挡/弱信号过期路数无效/偏紧标注/API不外卖/铁律/界面节齐）；回归四层流水线合判 verify 10/0 未破
- 守卫：追加前 `chair-pre-append-guard.mjs duanshi-four-layer-joint-ui <脚本>` pass exit 0；深查驾驶舱 5,070,922B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0。改前快照 `/tmp/s1-fljui-bak/`

## 边界照实
`amount=null`、`strategistApiForSale=false`（saleScope=strategist-api 整单拒）、`requiresJamesRuling=true`、`finalRuling=null`、`productionReady=false`、`executed=false`、`selfClosed=false`；截图未做（装机须批准）。

待指挥官裁：四层合判界面验收、判定口径（2路/90天/弱信号）定版、与流水线四层合判核心合并路线。
