# S4 ERP发票登记台真功能证据 2026-12-22
状态: 待指挥官验收, 不自销账, 未部署, 未接真账/税务, 金额全合成
- 核心 erp-invoice-register-desk-core.mjs 2874B sha256 281b0bfd: 发票录入(号/日期/对方/进项销项/含税额/税率), 含税<->不含税双向算税, 税率档[0,1,3,5,6,9,13]提案口径, 重复发票号拒, 汇总进项税/销项税/应纳(销-进)
- 验证 verify-erp-invoice-register-desk.mjs: 实跑两遍 18 pass / 0 fail
- 合成样例实算: 3张, 进项税1360, 销项税2600, 应纳1240
- 界面节 erp-invoice-register-desk-section.html 1837B 已追加驾驶舱1处, 真按钮+localStorage; 守卫 chair-pre-append-guard pass exit0; 改前快照 /tmp/s4-invoice-bak/
- 深查: 驾驶舱5089879B(并行增长报告时重数), 本节1处, 坏锚点0, section2855/2855平衡; 重复元素id 1处 dcr-out x2 为并行线所致非本节, 如实登记不垫绿
- 边界: synthetic=true, productionReady=false, ruling=null; 截图未做(装机须批准)
待指挥官裁: 税率档定版, 发票号格式口径, 应纳/留抵口径, 与凭证台并轨方式; P5凭证分档/P11对外开闸报James
