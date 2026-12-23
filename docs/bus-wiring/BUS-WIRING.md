# 总线接线 BUS-WIRING

真数接通明数:栏目 **20/20** 注册上总线,路由 **69** 条(column.method 白名单),
本地回环传输实测通;生产 gw 接通 **0/20**(GwTransport 未注入 endpoint/key,sender 缺一即拒 fail-closed,不冒充)。

## 接法(一根神经)
统一信封(id/ts/actor/column/method/args/kwargs/trace_id) -> 路由 -> 权限闸 -> 骨架白名单接口 -> 审计哈希链。
- 权限闸 fail-closed:无 actor/未知角色默认关;角色栏目集 admin/team 全20,user 9,public 3。
- tools/list 同尺:list_routes 只露有权路由,看不见不能调。
- 危险动作永不进总线:set_tier/freeze/approve_delete/trade/delete/grant 等 10 件。
- 预算闸:per-actor 上限,耗尽拒绝。
- 审计:每 dispatch 一条哈希链记录,verify_audit 验真。
- 传输抽象:LoopbackTransport 本地直达;GwTransport 须主席亲手注入 endpoint+key_provider+sender 才许发,本件不持钥匙值。

## 每栏目路由数
{"admin-superset": 3, "audit": 3, "auth": 6, "backup": 3, "brain-article": 3, "call-placeholder": 2, "chart": 3, "collab-chat": 8, "collection": 2, "data-sale": 3, "developer-ecosystem": 2, "erp": 6, "guanshi": 2, "health": 2, "junshi": 2, "matrix-social": 5, "membership-switch": 1, "notification": 6, "semantic-column": 1, "user-data-sovereignty": 6}

## 实测
test_bus_wiring.py 23/23 过:20注册/角色路由面/health·data-sale·notification·call占位经总线真调用/
危险6拒/public越界拒/未知拒/无actor关/坏信封拒/审计链/gw未接线拒/预算拒。

## 诚实边界
本地半枝:未接 gw 生产、未部署、生产接通 0/20、已部署0、可开卖0 不变;
下一步主席亲手注 gw endpoint+钥匙提供者 -> 单栏目试通 -> 逐栏目开闸(收费默认关)。
未入 Skill 定版、未入脑(embedding 阻)。
