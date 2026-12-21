# S1 军师冲突仲裁台真功能证据 (2026-12-22, 待指挥官验收不自销账)

- 核心 duanshi-conflict-arbitration-desk-core.mjs 3441B sha256 4c361259
- 界面节 duanshi-conflict-arbitration-desk-section.html 2440B 已追加进驾驶舱1处, 真按钮+localStorage, XSS转义
- 验证 verify-duanshi-conflict-arbitration-desk.mjs 3946B: 实跑两遍 17 pass / 0 fail; 回归旧冲突仲裁核心 35/0 未破
- 功能: 冲突录入(主题+甲乙主张+各方官方/独立/分母路数+证据日期), 状态由实字段推导标记:
  待补-证据不足(任一方<2路)/同强待裁/占优候选待指挥官(严格多且>=2)/升级待终裁;
  过期>180天(示例)降一档, 缺路逐名, 同主张/未来证据/未知路拒, 同ref幂等异内容拒覆盖,
  终裁/金额/售卖/凭证字段整条拒; 按状态筛选+汇总计数
- 守卫 chair-pre-append-guard pass; 深查驾驶舱5096997B(并行增长报告时重数)重复元素id0坏锚点0
- 边界: finalRuling=null终裁归James, amount=null, strategistApiForSale=false军师API不外卖,
  productionReady=false, executed=false, 未部署不接真源, 截图未做
- 待指挥官裁: 状态口径(2路门槛/180天过期)定版, 与旧冲突仲裁核心合并路线
