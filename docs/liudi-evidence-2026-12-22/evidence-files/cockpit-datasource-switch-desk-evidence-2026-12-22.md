# S6 数据源开关台真功能证据 2026-12-22
待指挥官验收，不自销账。本地样机，未部署。
- 核心 cockpit-datasource-switch-desk-core.mjs 1943B sha256 e693048a：开关切换+资格校验（基础免费/高级默认关、许可挡、付费源须James裁、公开须法律审核、未登记不可开）、代理资格（只厂商/开发者且有用户群体，平台分成60%-70%口径，amount=null不定价）、切换审计记录、关永远允许、幂等。
- 验证 verify-cockpit-datasource-switch-desk.mjs 两遍 16 pass / 0 fail。
- 界面节 cockpit-datasource-switch-desk-section.html 2360B 已追加驾驶舱1处：用户档切换、逐源开/关按钮、不可开原因当场显示、localStorage留痕。守卫 pass exit0。
- 深查：驾驶舱 5092256B（并行增长报告时重数）、重复元素id 0、坏锚点0。
边界：productionReady=false、amount=null、未部署、未接真源/支付。
待指挥官裁：开关资格口径确认、与数据源代理/会员开关并轨方式；定价归James。
