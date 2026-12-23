# 军师到期台证据 2026-12-22（S1真功能，待指挥官验收，不自销账）

本地样机，未部署、不接真源。与过期修正台分工：本台管到期账与逾期/临期清单，修正台管过期后修正建议。

## 实物
- 核心 `duanshi-expiry-desk-core.mjs` 5,781B sha256 `9169490c`
- 界面节 `duanshi-expiry-desk-section.html` 3,201B sha `f2f64f6d`，已追加进驾驶舱1处（登记+出到期账/清空真按钮，localStorage留痕）
- 验证 `verify-duanshi-expiry-desk.mjs` sha `a63f0ebf`：实跑两遍均 22 pass / 0 fail；回归过期修正台 21/0 未破；界面节内联JS `node --check` 过

## 真功能
- 四类条目（判定/授权/证据/案例）登记：签发日+有效天数推导到期日，状态 有效/临期(≤7天提案)/今日到期/已逾期/已结案 由实字段推导，不信自报。
- 逾期清单按逾期天数降序、临期清单按剩余升序、dueWithin(N) 查N天内到期。
- 结案须回填结果（命中/未中/半中/撤销）且结案人≠登记人；续期只出提案（proposedDueOn），`renewed` 恒 false，永不自动续。
- 拒收：重复id、坏kind、假日期、validDays越界、金额、自报状态、自动续期、军师API外卖、凭证/个人原始字段整条拒。

## 合成实算（判定日2026-12-22）
- e1判定 到期2026-12-31 有效；e2授权 到期2026-12-25 临期；e4案例 到期2026-12-29 临期；e3证据 到期2026-12-01 已逾期21天，结案（未中，结案人指挥官）后状态已结案。
- 续期提案 e2 +30天 → 2027-01-24，原到期日不变。

## 守卫深查
- 追加前 `chair-pre-append-guard.mjs duanshi-expiry-desk` pass exit 0；改前快照 `/tmp/s1-expirydesk-bak/`
- 深查驾驶舱 5,224,990B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0

## 边界照实
`amount=null`、`finalRuling=null`（终裁归James）、`strategistApiForSale=false`、`renewed=false`、`productionReady=false`；临期7天为提案口径；截图未做（装机须批准）。

## 待指挥官裁
临期天数（7天）定版、与过期修正台/案例回流台并轨方式、真判定到期账接线时点与唯一操作人。
