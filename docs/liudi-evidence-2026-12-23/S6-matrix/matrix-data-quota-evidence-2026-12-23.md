# 证据：矩阵数据接口配额骨架包（S6，待指挥官验收，不自销账）

归件器官：矩阵社交+会员+总线。唯一操作人 liudi-s6。只读本地合成样机，不部署不收费不登记总线不接真数据/真key。

## 接口卡五栏
- 输入：createDataQuotaGate/setTier/activateData/deactivateData/registerByoSource/callPlatformData/callByoSource/getAccount/snapshot/validateDesk/validateDataQuotaState；口径 CMD20261223052 三档暂定 + CMD20261223053 八件裁定（开通制、分档配额超额降速不加费、自带源key不进总线、军师不外卖、price=null）；配额带数值为提案样机数（窗口1000单位/降速0.25）未定版待指挥官裁。
- 输出：{ok,reason?,...} 逐景逐名，五景全可跑（见下）。
- 字段：账户 tier/dataActivated/byoSources/windowUsed/degradedCalls；自带源只存 sourceId/endpoint/keyRef(srvref:)，viaBus=false、busLoad=0 恒定；超额 degraded=true、extraCharge=0、price=null；审计哈希链只存动作与对象id。
- 错误态：data_not_included/byo_not_included/platform_data_high_only/data_not_activated/strategist_not_for_sale/ssrf_blocked/raw_key_forbidden/bad_key_ref/duplicate_source/source_not_found/bad_user/bad_tier/bad_units/bad_scope/bad_source_id/bad_endpoint 逐名整拒。
- 验收数：verify-matrix-data-quota.mjs 44 pass / 0 fail。

## 实跑五景（--write）
1. 普通：平台数据 data_not_included、自带源 byo_not_included、开通 data_not_included 全拦。
2. 中等：自带源登记过、调用 viaBus=false/busLoad=0 直连；平台数据 platform_data_high_only、开通同拦。
3. 高等：未开通 data_not_activated；开通后 600+400=1000 单位恰配额全速，第1001单位起 degraded=true、speedFactor=0.25、slowdown-queue、extraCharge=0 不硬拒；窗口滚动重置；降级自动关开通面。
4. 军师 scope 三档全 strategist_not_for_sale。
5. SSRF（192.168/169.254元数据/http/localhost/10网）全拦；原始 apiKey 入参 raw_key_forbidden，状态内藏原始key篡改整拒。
- 篡改整拒：price/配额带/加费/普通开数据/军师可卖/自带源上总线/普通开通/审计链/charging 共10例。
- --charge 拒绝 exit2。

## 诚实边界
骨架齐≠已验收≠已部署≠可收费；registeredOnBus/deployed/publicOpen/charging/accepted/executed 全 false，price=null。配额带数值与窗口时长提案未定版；待指挥官裁：配额带定版、窗口口径、是否入会员开通链；价格/收款/商用数据路线升 James。

## 实物（驾驶舱files/）
- matrix-data-quota-core.mjs
- verify-matrix-data-quota.mjs：44/0
- matrix-data-quota-status-2026-12-23.json（--write 实跑）
- matrix-data-quota-page-2026-12-23.md（未发送）
- matrix-data-quota-evidence-2026-12-23.md（本件）
