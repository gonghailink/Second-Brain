# S3 会员进度开发（liudi-member-progress-s3-1227）

判定：照会员图纸进度，会员信息账号栏目后端接线补丁副本实测过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 开关账
- begin ack/taken 2026-12-27 14:23:01 北京时间，延迟 19.0 秒，latency_unknown=false，ledger_start 14:23:03 两行齐；交付行未投不冒充。

## 图纸行与进度
- 会员图纸「会员信息账号栏目」：看到每个会员开通情况，不然不知道哪些用户开通会员。
- 进度亲核：前端栏目与渲染已入本体（`public/js/membership-accounts.js` 调 `member_accounts`），后端面核 `membership-accounts-face-core.ts` 已在，但方法未登记白名单、后端未接线，栏目永远异常拦截。真缺口在本件补。

## 施工（补丁副本）
- 补丁 `scripts/member_progress.patch` 13,637B，sha256 `aaaeb948…7e22`，三文件：
  - `cockpit-ui-api-core.ts` 白名单加 `member_accounts`。
  - `cockpit-ui-backends-batch10.ts` 新增 `member_accounts` 方法：非管理员走面核拒且不漏名单；管理员查 users（默认 50、上限 200 刹车），逐人经会员中心单一源取档位/到期/开关行，面核汇总已开通/未开通/已到期与开关开数。
  - 新增单测 `membership-accounts-face-core.test.ts`。
- 实测：vitest 副本 2/2 exit 0（非管理员不漏名单；管理员三会员未开通/已开通/已到期、active=1、sellable=0）。
- 本体 `git apply --check` 过（仓头已前进仍可套），本体未套入未改。
- tsc 全仓三处既有隐式 any（batch10 旧行 orders/events map），本批新行零错明标，不冒充全绿。

## 缺口谁动
唯一操作人套补丁入本体→部署后管理员真名单回读+截图才销账；外部只看自己、会员地址不暴露。掌舵人不用动手，首收/价格/法律闸归掌舵人。

边界：只补丁副本+实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
