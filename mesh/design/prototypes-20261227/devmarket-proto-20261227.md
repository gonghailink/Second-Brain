# 开发者市场样机（2026-12-27，S3 liudi-devmarket-proto-s3-1227）

判定：本地纯逻辑样机建成并亲跑自测 23/23；未接总线/后端、未部署、未上架、未收费，price=null、sellable=0、charging=false。不自销账，待指挥官验收。

## 实物
- `wiki/scripts/devmarket_proto.mjs` 5,306B sha256 `b870cae8…deb0d`
- 本件 `wiki/devmarket-proto-20261227.md`

## 口径（对版仓内 `src/lib/dev_market_check.js`）
- 只卖开发产品 7 类：app/skill/data_product/api_service/plugin/template/ai_agent_config。
- 拒 6 类：实体 physical_goods、虚拟人生 virtual_life_goods、金融 financial_product、医疗 medical_product、赌博 gambling、成人 adult；未知类目同样拒。
- 逐国 fail-closed：合规配置缺失拒、卖家国/目标国格式与重复校验、被禁国点名、逐国受限类目点名，不冒充全球可卖。
- 卖家须声明权利+许可证类型；含他人个人数据拒；凭证字段（含嵌套）硬拒。
- 佣金默认 10%（开发者 90%），灵活配置（自测 15%→开发者 85%），越界拒；没卖不收。
- 开关缺行标 pending：entitlement.js 内 `developer_market` grep 0（亲核），样机 `switchState='pending'`，只到待审 intent，不真上架。
- price 恒 null、sellable 锁 0（配置试图开 sellable 整单拒）。

## 亲跑真数
- begin ack 2026-12-27 08:16:33、taken 08:16:35 北京时间，真延迟 28.73 秒，latency_unknown=false，开工行 08:16:36。
- 仓头亲核 HEAD=origin/main=`dac4c540` 脏 0，与派单仓头一致；triad all PASS；REFERENCE 24,699B 子弹头 grep 1。
- `node --check` 过；`node scripts/devmarket_proto.mjs --selftest` exit 0：`selftest ok pass=23 fail=0 categories=7 rejected=6 commission=0.10 sellable=0 price=null`。

## 边界
只做本地样机，未改仓内本体、未接总线/会员开关、未部署、未上架、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。下一步：指挥官裁开关行（developer_market/data_resell 是否入表及档位）后唯一操作人施工+回读。
