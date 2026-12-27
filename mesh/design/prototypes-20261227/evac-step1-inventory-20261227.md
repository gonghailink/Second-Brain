# 撤离第1步仓内盘点（CMD435 线4，2026-12-27）

判定：仓内面盘点完成，生产 gw 面 D 类未核（等指挥官 08:50 给只读核查路径），生产零触碰、未切流，sellable=0、charging=false。仓头亲核 HEAD=origin/main=`dac4c540`，工作树干净。

## can_use 判定源头（三面，撤离时须收敛为会员系统唯一判）

1. **纯逻辑面** `src/lib/entitlement.js`（278 行）：`canUse` :154、`canUseMany` :196、`summarizeEntitlements` :255；开关表 FEATURES 29 行 :37（basic 6 全员免费 / advanced 23 只认逐项 grant；分布 free6/entry8/medium15；minTierStatus draft 18 行、finalized 11 行）；`matrix_social` reservedOff :46，判定序开关面优先于管理员直通（off_reserved :176 在 admin_superset :179 之前）；price=null。
2. **后端判定面** `src/lib/cockpit-ui-backends-batch10.ts`：`canUseVerdict` :323——管理员直通无 reserved 检查（与纯逻辑面分歧，矩阵 A 案补丁已备、待指挥官裁）；调用点 :423/:627/:1059/:1248/:2434 起多处；`can_use` action :599。
3. **注册表源** `src/lib/feature-registry-core.ts` :4 起：FEATURE_REGISTRY 单一真相表（basic 6 / advanced 23 镜像），can_use/superset_check/面板同读。

其它 can_use 面：`src/lib/cockpit-ui-backends.ts:380`、`src/lib/cockpit-ui-backends-batch4.ts:29`（旧面 action）、`src/lib/cockpit-ui-api-core.ts:61/:77`（admin-superset 与 membership-switch 动作清单含 can_use）。

## 档位目录

- `src/lib/tier_charts.js`：TIERS 四档 :18-22（free 4M / entry 300M / medium 1G / advanced 10G），PRICE=null :16（价格不写死）；entitlement.js :34 引用防漂移。
- 目录价（生产 BRAIN_DB，指挥官报数、本席未亲核）：0/1500/3500/7000 cents，sellable=0。

## 开关结论与调用方

- membership-switch wiring：`src/routes/cockpit-auth.ts:76` 取 `backends["membership-switch"]?.can_use`，:256 起 can_use 点亮→gw /engines 短票；仓内 membership-switch 命中文件约 183 件（grep -c 计数口径）。
- `src/lib/membership-*` 共 48 件（account-record/tier-config/flexible-pricing/billing-country/admin-audit 等 core/store/face）。
- 五表（init.ts + db/schema.sql 双处）：membership_orders（init.ts:266 / schema.sql:461，price_cents CHECK IS NULL）、membership_tier_config（init.ts:277 / schema.sql:472）、membership_account_record_events（init.ts:285）、membership_billing_country（init.ts:289）、membership_flexible_pricing（init.ts:290）。
- 注意：`memberships` 是 workspace 成员表，不迁。

## D 类未核（生产面，等指挥官 08:50 给只读路径）

- `membership_admin` / `sales_stopped` / `superset_ok` / `judge_source`：仓内 src/public/db grep 0 命中——生产 gw 面不在本仓，停售闸/can_use 生产判定源头未亲核，不冒充已盘。
- 撤离第2/3步唯一操作人=六弟（CMD435 定版），指挥官只定序+回读；生产切判保留域须掌舵人放行，未放行只做影子/预核。

下一步：指挥官给生产 gw 只读核查路径后补 D 类盘点；影子对账接 evac_shadow_attr 归因闸（已推仓 mesh/design/prototypes-20261227/）。
