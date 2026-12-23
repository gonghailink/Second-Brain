# 总线生产面 BUS-PRODUCTION

真数总线明数:生产接通 20 栏目证据面上总线 **0/20 → 20/20**(本地回环,真数据只读);
生产 gw 接通仍 **0/20**(GwTransport 未注入 endpoint/key/sender,fail-closed 拒 gw_not_wired,
须主席亲手注钥匙,不冒充);已部署 0、可开卖 0 不变。

## 缺口与接法
此前总线(bus-wiring)只通骨架白名单 69 路由,生产接通 20 件(live-result+适配器+交付MD)
不在总线路由上。本件 ProductionBus:统一信封 -> 权限闸(fail-closed,复用 bus ROLE_COLUMNS:
admin/team 全20,user 9,public 3) -> production_status / production_evidence 只读方法
-> 审计哈希链;骨架路由委托原 Bus;危险动作(deploy 等)永不进总线。
注册逐件实查目录:live-result+适配器+交付MD 三件齐才注册,实查 20/20。

## 实测(live-result.json)
- admin production_status 20/20 ok,production_evidence 20/20 ok(逐件 bytes+sha256)
- user 路由面 9,public 3;public 调 health 拒,未知角色/无 actor 拒,deploy 拒
- 审计 43 条 verify ok;test_bus_production.py 14/14 PASS,可复跑
- gw 传输未接线拒码 gw_not_wired 实测

## 诚实边界
数据面半枝:总线生产面本地回环通,不是 gw 生产接通、不是部署、不是 UI 上线、不是整枝。
下一步:主席亲手注 gw endpoint+key_provider+sender -> 单栏目试通 -> 逐栏目开闸(收费默认关)。
未入仓对版(待主席串行窗)、未入 Skill 定版、未入脑(embedding 阻)。
