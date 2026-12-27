# 会员信息账号栏目 · 每会员开通情况（2026-12-27）

判定：账号栏目模型施工实测 7/7 过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 14:16:46、taken 14:16:47、ledger_start 14:16:48 北京时间，延迟 11.39 秒，latency_unknown=false，两行齐；交付行未投不冒充。
- 仓头 `44fa6a92`；本体已有 membership-account-record 核（51,116B）+ face 核、member_center 面、会员核 72 件，但无「每会员一览」栏目面。
- 栏目形态：内部账号栏目一表看全部会员——账号/名称/档位/状态/已开通开关/未开通/到期/宽限期，四档人数汇总，搜索+档位筛选；点一行看该会员开通详情。
- 走线：内部经 gw 总线直通看全部（管理方便、攻击面小），外部用户只看自己一行，会员地址不暴露；matrix/call OFF_RESERVED 与军师 API NEVER_SOLD 在开通列硬关不显已开。
- 原型 `scripts/member_accounts_code.py` 2,145B sha256 `77972dc0…abc` 亲跑 7/7：内部全表+四档汇总、预留硬关、外部只看自己、未登录拒绝、搜索、档位筛选、sellable=0。

缺口谁动：唯一操作人账号栏目入驾驶舱内部面+接会员真源（account-record/can_use 结论）→真会员回读+截图才销账；掌舵人不用动手。
