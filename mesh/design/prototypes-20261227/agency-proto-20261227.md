# 数据源代理样机（2026-12-27，S4，liudi-agency-proto-s4-1227）

判定：本地纯逻辑样机建成并亲跑自测 25/25 过；未接总线、未部署、未收费，sellable=0、charging=false、price=null。不自销账，待指挥官验收。

## 实物
- 脚本 `wiki/scripts/agency_proto.mjs` 8,730B，sha256 `a391e2bc…9b6df`
- 亲跑：`node --check` 过；`node wiki/scripts/agency_proto.mjs --selftest` exit 0，`selftest ok pass=25 fail=0 switchDefault=off legalGateDefault=not_passed platformShare=60-70 sellable=0 charging=false price=null`

## 闸序（fail-closed）
军师永不卖 → 法律门 → 代理开关 → 资格 → 数据源许可面，逐项拒、缺一不开。

- **代理开关默认关**：`agencySwitchOn=false`，法律门过但开关关仍拒（`agency_switch_off`）。
- **法律门未过拒开**：`legalGatePassed=false` 默认，拒（`legal_gate_not_passed`）；法律审核硬门照旧，内部自检不算过门。
- **军师 API 永不卖硬拒**：`strategist_api/junshi_api/military_advisor_api` 及 kind=strategist_api 全拒（`strategist_api_never_sold`），闸序最先，任何开关/档位/资格开不了；只卖其它引擎数据（James 2026-12-21）。
- **资格**：只认厂商 vendor / 开发者 developer 且用户体量 ≥ 门槛（默认 1000，可配不写死）；普通/付费用户拒（`ordinary_user_no_resale`，开关只自用无转售权）；体量不足拒；其它角色拒。
- **分成平台 60-70 灵活配置**：默认平台 60%、代理 40%；配置可调至 70/30，越出 60-70 区间整单拒（护栏，平台最少六成、最高七成，James 2026-12-20）；结算模拟只算比例不收真钱。
- **许可面**：share-alike 只进开放衍生面拒入封闭代理；许可未双过（conditional/fail）拒；非数据源 kind 拒。
- **sellable 锁死 0**：配置试图改 sellable/charging/price 整单拒；首收与价格 James 裁。

## 旁证
- begin ack 2026-12-27 08:06:27、taken 08:06:29 北京时间，真延迟 50.08 秒，latency_unknown=false，开工行 08:06:31。
- 仓头亲核：派单时 3b06bf97，fetch 后 HEAD=origin/main=`9cee180b`（presence 心跳提交），脏 0；本单未改仓内本体。
- triad all PASS；REFERENCE 24,699B 子弹头 grep 1（08:00 窗覆盖后主席重落）。

## 边界
只做本地样机，未接总线/会员开关、未建代理目录、未部署、未上线、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。入本体须指挥官排格点名唯一操作人，法律门+James 首收裁定前不开卖。
