# S1真功能证据：军师普通公司格台（2026-12-22，待指挥官验收，不自销账）

- 核心 duanshi-ordinary-grid-desk-core.mjs 4,294B sha256 9ed23f05；界面节 duanshi-ordinary-grid-desk-section.html 2,648B sha aa683793，已追加进驾驶舱1处；验证 verify-duanshi-ordinary-grid-desk.mjs 1,978B。
- 真功能：普通公司格录入校验（公司/行业/规模四档/年份/八维现金流·客户结构·订单跑道·成本纪律·团队稳定·合规·融资韧性·下行韧性0-2/证据路数0-5/来源必填），评分标记满分16（稳健候选提案须8/8+总分≥12+无0维+证据≥2路；观察≥8；偏弱<8；缺维逐名/证据<2恒待补），排行+标记/行业/规模计数；界面真录入+评分按钮+localStorage。
- 合成实算：合成普通甲14/16稳健候选（提案）、乙10/16观察、丙缺7维待补。合成样例不冒充真数据。
- 硬闸：金额非空、投资建议/估值、军师API外卖、个人原始、确认冒充、未知维、坏规模/行业、重复公司年份全拒。
- 验证：20 pass / 0 fail（两遍+记账后回读复跑）；回归上市格19/0、国家格21/0未破。追加前 chair-pre-append-guard pass exit0；深查驾驶舱5,158,450B（并行增长报告时重数）、本节1处、重复元素id 0、坏锚点0。改前快照 /tmp/s1-ordinarygrid-bak.html。
- 边界：ordinaryConfirmed=false（候选≠确认）、buyRecommendation=null、amount=null、strategistApiForSale=false、finalRuling=null、终裁归James、executed=false、productionReady=false；本地样机未部署，截图未做（装机须批准）。
- 待指挥官裁：标记阈值定版、与四层合判台并轨方式、真源接线时点。
