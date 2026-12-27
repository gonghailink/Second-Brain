# 会员账号入本体补丁副本（2026-12-27）

判定：账号栏目补丁副本实测过；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

- 开关账 begin ack 2026-12-27 14:17:13、taken 14:17:14 北京时间，延迟 22.27 秒，ledger_start 14:17:15 两行齐；交付行未投不冒充。
- 掌舵人要求：会员信息账号栏目，看到每个会员信息的开通情况。
- 现状亲核仓头 89ac6721：本体只有我的账号记录/我的会员中心（本人面），无管理员会员账号总览栏目，grep cockpit-membership-accounts 本体 0。
- 补丁 scripts/member_accounts_body.patch：新增 src/lib/membership-accounts-face-core.ts（管理员面，行注入自会员唯一源不重判权益，非管理员 admin_only 不漏名单；每账号档位/到期/状态已开通未开通已到期/开关开数关数/逐开关状态；price=null sellable=0）、public/js/membership-accounts.js（同源 /cockpit/api/call membership-switch/member_accounts，表格账号/档位/开通情况/开关/到期，共数已开通数，异常拦截不伪造）、public/index.html 会员中心后加会员信息账号栏目锚点+脚本引用。
- 实测：node --check 前端过；mock 渲染 2 账号 render_ok（已开通显示、账号名转义防注入）。
- 内部口径：内部走 gw 总线直通看账号面，外部会员只看自己，会员地址不暴露。

缺口谁动：唯一操作人套补丁入本体→member_accounts 方法接会员唯一源真行→部署管理员真名单回读+截图才销账；掌舵人不用动手。

边界：只补丁副本+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
