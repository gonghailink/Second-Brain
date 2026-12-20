# 数据代理骨架 (batch543)

判定: **骨架样机过** (测试 18/18 本席实跑; batch504/509/531 回归各 16/16 不破), 凭证扫描 0.

## 是什么
图纸 v2-v12 的 P1 骨架机器形: 母体数据代理 = 唯一对外供数出口.
三门面 (母体直卖/独立售卖站/代理商网站) 共用本骨架, 永不直连
货架/注册表/炼金. import 真器官不重写: batch504 契约 (ROUTES/
SCOPES/许可闸/版本协商) + batch531 GraceSwitch (开关+宽限) +
注册表 v5 license_gate 一手读.

## 调用链 (每步拒绝不扣点, 审计哈希链留痕)
版本协商 (异主版本 406) -> 路由匹配 (未知 404, 预留 501) ->
鉴权 (key_id->user, 只记 id 不存值) -> 许可闸最严组件
(fail-closed) -> 开关/scope/配额 (总开关关全体切断, 宽限降档) ->
供数 (provider 注入, 默认样机锚点标 sample) -> 计点 -> 信封
(provenance/calibre/conflict/freshness/attribution 必带).

管理员超集直通不设开关, 但许可闸不绕. bus_or_brain_access=false 写死.

## 实证要点
- grain (usda+fao-production 合格) 200 扣 2 点; trade 组件 comtrade
  conditional 未落地 -> 403 license_gate_blocked 如实拦截, 不放宽.
- 欠费进 GRACE 后小额 grain 仍通 (承 batch531 降档).
- 审计篡改可检.

## 待补
真鉴权 (Key 哈希/示一次/轮换) 与支付事件接线、炼金 provider 真接
(现样机锚点)、限速/配额周期重置、开关面入母体管理 UI、脑内
《数据炼金方式》登记待 embedding 恢复、施工时点保留域.
未部署未接生产总线未定金额.
