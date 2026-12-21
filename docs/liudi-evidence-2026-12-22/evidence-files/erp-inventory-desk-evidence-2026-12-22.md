# S4 ERP库存台 证据 2026-12-22
- 核心 erp-inventory-desk-core.mjs 2816B sha256 5d1ed826: parseMovements/summarizeInventory/makeInventory, 出入库录入+移动加权均价+库存量/值统计+负库存/低库存标记, 合成数据
- 合成样例实算: 2商品 入200出75存125, 办公纸存120均价22.5, 墨盒存5低库存, 库存值3100
- 验证 verify-erp-inventory-desk.mjs 两遍 18 pass / 0 fail (含拒方向/负数量/入库无单价/短行, 出库超库存标记)
- 界面节 erp-inventory-desk-section.html 1443B 已入驾驶舱1处, 真按钮+localStorage, 守卫pass exit0, 深查驾驶舱5105067B(并行增长报告时重数)重复元素id 0坏锚点0; 改前快照 /tmp/s4-inventory-bak/
- 边界 synthetic=true productionReady=false ruling=null 未部署未接真账 截图未做 不自销账待指挥官验收
- 待指挥官裁: 均价口径(移动加权)定版、低库存阈值10定版、负库存处置、与凭证/科目台并轨; P5凭证分档/P11对外开闸报James
