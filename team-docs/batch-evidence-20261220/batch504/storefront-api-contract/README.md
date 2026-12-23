# 售卖站数据接口契约预留（batch504/storefront-api-contract）

判定**契约预留过 / 未部署**，测试 **16/16 过**（本席实跑）。
出处：掌舵人 2026-12-20 18:25 令「预先留数据接口，方便我们将来可以设计售卖的网站」；
承 batch497 独立售卖站设计、batch264 首卖面、batch413 HTTP 形、batch474 注册表目录面。

## 预留了什么

- **契约版本** `1.0.0-reserved`，URL 主版本 `/v1`：次版本只加不删不改义；
  删路由/删 scope/改计点/改鉴权 = 破坏性变更，兼容闸 `check_compatible()` 实测拦截，
  须升主版本双跑过渡，弃用通知 ≥90 天。版本协商异主版本回 406 不静默降级。
- **路由 33 条**：已有样机面 18 条（health/目录/注册表/来源/厂商入驻审核/配额/
  webhook/五付费查询，逐条 grep 对账 batch413/474 实存）+ 售卖站预留面 15 条
  （plans/accounts/keys/subscriptions/usage/invoices/refund-requests/status/
  chokepoint 指标），预留面 status=reserved、未实现回 501，不冒充已上线。
- **scope 8 个**：现行 5 个与 batch264 SCOPES/COST 逐项对平（筛查 5 点、债务/贸易/
  粮食各 2 点、聚合 10 点，目录读不计点）；无 scope 三指标预留
  `indicator.chokepoint/debt_x_sanctions/population`，points=null，
  启用须平台圈裁定入册。
- **信封与错误码**：指标响应必带 registry_provenance/calibre/conflict_label/freshness，
  证据不冒充八维判定；错误码表含 scope 未批 403、配额 429、许可闸 403、版本 406。
- **鉴权隔离**：买家 Key 只认售卖站、scope 绑定、哈希存储、明文只显一次、吊销即时；
  售卖站独立账号一邮箱一账号、与平台账号不互通；Key 与总线钥匙/平台令牌零关系，
  售卖站摸不到总线/母舰/大脑（auth.bus_or_brain_access=false，单测守）。
- **定价只留结构**：plan 字段与单项/套餐/厂商三模式钉死，price/currency=null，
  金额团队定案报掌舵人、施工时点保留域；退款 AI 备单人工批准。
- **许可闸 fail-closed**：逐源 license 字段不全/未知/未批一律禁付费面，
  `license_eligible()` 单测守；衍生指标按最严组件（承 batch497）。

## 实物

- `storefront_contract.py` 11,280B：契约正本 + negotiate/check_compatible/license_eligible
- `contract.json` 8,106B：机器可读契约（模块真跑生成，将来售卖站前端/文档直接读）
- `test_storefront_contract.py` 3,065B，16/16

## 待补

上线五闸不变：82 源许可审计、真鉴权接线、定价定案+支付链实测、法律审核、
掌舵人裁施工时点。预留路由实现时逐条把 status 从 reserved 改 prototype 并过兼容闸；
脑内《数据炼金方式》登记待 embedding 恢复亲写。未部署、未接生产总线、未接支付。
