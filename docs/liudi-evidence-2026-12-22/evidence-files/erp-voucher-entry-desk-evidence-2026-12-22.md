# S4 ERP凭证录入台 证据 2026-12-22
- 核心 erp-voucher-entry-desk-core.mjs 2091B sha256 1e3d7e9c: parseLines/validateVoucher/makeVoucher, 借贷平衡校验, 合成金额
- 验证 verify-erp-voucher-entry-desk.mjs 两遍 14 pass / 0 fail
- 界面节 erp-voucher-entry-desk-section.html 1145B 已入驾驶舱1处, 守卫pass, 深查重复0坏锚0
- 边界 synthetic=true productionReady=false ruling=null 未部署未接真账 不自销账待指挥官验收
