# S6真功能交付：驾驶舱会员开关台（待指挥官验收，不自销账）
- 时间：2026-12-22 05:38 CST起施工；本地样机，未部署，productionReady=false
- 口径：James 2026-12-21定版——会员是收费方式不是卖品，买数据使用权+高级开关开通权；基础免费常开、高级默认关、单项/套餐用户自选只记选择；通话预留不卖；军师API不外卖；管理员超集不设会员门；档名定价未设计，amount=null，支付未接线，法律未审不上线
- 实物：core 2548B sha aeafed60；section 2592B sha db2f0a98 已追加驾驶舱1处真按钮+localStorage；verify 1755B sha a7e7a69d
- 验证：verify三遍 15 pass / 0 fail（基础常开不能关/高级默认关/基础会员挡/高级会员开/管理员超集/通话预留挡/军师不外卖/单项套餐只记选择金额null/无价格字段）
- 守卫：chair-pre-append-guard pass exit0；深查驾驶舱5099589B（并行增长报告时重数）本节1处重复元素id 0坏锚点0；改前快照/tmp/s6-member-bak/
- 边界：ruling=null executed=false amount=null paymentWired=false priceDesigned=false；截图未做（装机须批准）
- 待指挥官裁：开关清单口径、与数据源开关台并轨、会员开通真接线时点；档名定价归James
