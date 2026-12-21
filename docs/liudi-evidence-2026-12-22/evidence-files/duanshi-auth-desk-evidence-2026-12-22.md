# 军师授权台真功能证据（S1，2026-12-22）

待指挥官验收，不自销账。本地样机，未部署，不接真鉴权。

## 做成的功能
谁能调军师、调到哪一档、何时过期、怎样撤销，逐项登记判定。与个人格授权台分工：那台管用户个人数据分档，本台管操作者调用军师引擎的授权。

- 七角色（james/commander/liudi/team-member/gemini-adviser/developer/public-user）× 五档（read/judge/action-translate/personal-grid/admin）。
- 角色上限（提案口径）：军师 API 不外卖（James 2026-12-21 定），公众/开发者/Gemini 参谋最高只读档；team-member 最高合判档。
- 授予权限：管理档、个人格档只 James 授（个人格 J1 独立轨）；合判/行动档只指挥官或 James 授；自授拒（James 除外）。
- 保留域（钱/凭证/物理/对外承诺/方向/定价）永不经本台放行，判定恒 gated 待 James；售卖/金额/凭证/个人原始字段整条拒，金额恒 null。
- 有效期必填：到期不晚于生效拒；时长上限提案 read 365 天、judge/action/personal-grid 90 天、admin 30 天。
- 登记闸：同 id 同字段幂等、异字段冲突停闸不覆盖；撤销只授予人/指挥官/James，撤销后判定 revoked。
- 判定只认登记不信自报：granted/expired/revoked/not-yet-effective/no-grant/gated 逐名出因；James 恒终裁档。
- 界面节真表单（授予人/被授人/档位/用途/天数）+ 登记/查询两按钮 + localStorage，已入驾驶舱 1 处。

## 实物
- 核心 `duanshi-auth-desk-core.mjs` 7,061B sha256 `8a5ff889`
- 界面节 `duanshi-auth-desk-section.html` 3,894B sha256 `6fe98693`，已追加进驾驶舱 1 处
- 验证 `verify-duanshi-auth-desk.mjs` 4,245B sha256 `9ae5af79`：实跑两遍均 25 pass / 0 fail；回归个人格授权台 26/0 未破

## 守卫深查
追加前 `chair-pre-append-guard.mjs duanshi-auth-desk` pass exit 0；深查驾驶舱 5,237,379B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。
改前快照 `~/.cache/s1-authdesk-bak/`（注：施工时 /tmp 已满 512M/512M，多为各线驾驶舱快照，改用 home 缓存；/tmp 清理待主席处置，本线未删他线快照）。

## 边界照实
`amount=null`、`strategistApiForSale=false`、`finalRuling=null`、终裁归 James、`productionReady=false`、`ruling=null`、`executed=false`、`selfClosed=false`；截图未做（装机须批准）。

## 待指挥官裁
角色上限与时长上限提案口径定版、与真鉴权（OAuth scope）接线方式、授权登记落点与审计并轨。
