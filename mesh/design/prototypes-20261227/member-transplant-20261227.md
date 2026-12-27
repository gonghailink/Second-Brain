# 会员代码移植支付系统盘点（2026-12-27）

判定：之前会员代码可移植，主体保留自有层、对应支付器官、可视化面现成；未改本体、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 盘点亲数（仓头 44fa6a92）
- 后端会员核：`src/lib/membership*` 67 件 + entitlement.js，合计 609,582B。
- 前端可视化面：`public/js/membership*.js` 74 件，467,094B（会员中心/套餐/账单/续费/取消等面现成）。
- 会员单测文件 339 件。
- 核心四件：membership-routes-core.ts 14,298B（五窄路 status/intent/webhook/tasks/catalogue）、membership-firewall.ts 12,143B、package-four-tier-core.ts 3,705B（四档目录唯一源 planPackageFourTierWithConfig）、entitlement.js 13,299B（can_use 开关判定）。
- 目录端点已 fail-closed：无源 503 sellable=0 price=null，不硬编码价格。

## 移植对应（支付系统 = 自有会员层 + KillBill 器官学法 + Hyperswitch 收钱器官）
| 现有代码 | 移植去向 | 方式 |
|---|---|---|
| package-four-tier-core 四档目录 | 会员目录唯一源（KillBill catalog 对应） | 原样保留，价格配置驱动 |
| membership-routes-core 五窄路 | 会员判定接口，总线拉线验票 | 原样保留，加下单/webhook 四面契约 |
| entitlement.js can_use | 权限开关判定（KillBill entitlement 对应） | 原样保留，OFF_RESERVED/NEVER_SOLD 硬关 |
| cockpit-*-subscription-core 订阅状态机 | 会员等级状态机（KillBill subscription 对应） | 保留一套，防三套状态机打架 |
| membership-grace/renewal/refund 核 | 宽限7天/续费提醒/退款回收（overdue 对应） | 原样保留 |
| payment-entry/billing-entry 核 | Hyperswitch router 下单面 | 改指收钱器官，卡 token_only |
| webhook/intent 路 | Hyperswitch webhook 验签去重先落账 | 契约对接，付款→等级→自动开开关 |
| public/js/membership* 74 面 | 可视化会员系统面（驾驶舱内） | 原样保留，用户只在驾驶舱购买 |
| membership-firewall | 外部入口防火墙 | 原样保留，内部走总线不经会员 |

## 可视化会员系统形态
- 用户面：驾驶舱会员中心（四档目录/开关状态/账单/续费/取消）74 面现成，语言按钮十二语言。
- 管理面：tier-config-admin/flexible-pricing-admin 改价改档不重新发布，数值不写死。
- 内部面：走 gw 总线直通不经会员，管理方便、攻击面小；会员地址不暴露。

## 缺口谁动
唯一操作人：总线会员面卸载切判（影子对账后，生产切判掌舵人放行）→四面契约入本体→Hyperswitch 宿主裁定后沙箱全环影子 diff=0→可视化面真回读截图销账。掌舵人管宿主成本/首收/价格/法律闸，现不用动手。

边界：只盘点+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
