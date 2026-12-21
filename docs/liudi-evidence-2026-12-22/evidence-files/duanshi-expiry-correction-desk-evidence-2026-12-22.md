# S1真功能证据：军师过期修正台（2026-12-22，待指挥官验收，不自销账）

本地样机，未部署、不接真源。判定过期标记＋修正建议由实字段推导，不信自报。

## 真功能
- 登记：主题+判定+签发日+有效天数(或到期日,两者须对版)+证据路数0-5；未来签发/无有效窗/到期不晚于签发/路数越界拒收；同ref同内容幂等、异内容覆盖拒。
- 过期标记：有效期内(>30天)/临期(<=30天提案口径)/已过期-待回填/命中/未中/半中；到期前回填结果拒收，结果覆盖拒。
- 修正建议：临期提前刷新；过期未回填先回填+刷新重判且不得继续引用；命中续期提案；未中修正提案(降权重/补独立证据路/阈值调整待裁)；半中部分修正提案；证据<2路先补第二路。
- 只建议不自动修正：correctionAdopted恒false，自动采纳/终裁/金额/售卖/凭证字段整条拒；终裁归James，军师API不外卖。
- 界面节真按钮+localStorage，已入驾驶舱1处，守卫pass。

## 实物
- 核心 duanshi-expiry-correction-desk-core.mjs 5,390B sha256 ebfd171d
- 界面节 duanshi-expiry-correction-desk-section.html 2,534B sha256 78f896e5
- 验证 verify-duanshi-expiry-correction-desk.mjs 3,478B：实跑两遍 21 pass / 0 fail，记账后回读复跑见开关账
- 深查驾驶舱 5,102,123B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0；改前快照 /tmp/s1-expiry-bak.html

## 边界
amount=null、finalRuling=null、strategistApiForSale=false、correctionAdopted=false、executed=false、productionReady=false；临期30天为提案口径；截图未做（装机须批准）。

待指挥官裁：临期阈值30天定版、修正建议口径与权重/阈值调整衔接、与案例回流台并轨方式。
