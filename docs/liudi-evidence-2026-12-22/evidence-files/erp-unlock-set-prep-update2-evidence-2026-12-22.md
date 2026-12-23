# S4 ERP解锁集预备更新v2证据（2026-12-22，停刷模板，待指挥官验收，不自销账）
- 缺口：解锁更新件晨包登记20件/295过期（现22件/329下限口径）、未回链零后悔更新逐件正式执行门、未算覆盖缺口；本件三方对账，v1原件不改不删。
- 实算：预备建成且就绪5/5；执行门对版5/5（owner/injectFields含逐依赖rulingLetterId+scopeCovered/scopeNotCovered/停报>=4，W5=commander+james:P11）；现状可注入0/5三里程碑全locked。
- 覆盖：解锁并集8项（P12/P1/P2/P3/P8/P9/P10/P11）预备覆盖6项，无预备挂载P12/P3逐名登记，补预备与否待指挥官裁。
- 合成模拟：仅P1→W1；P11 partial→W5不可注入且M2 locked；全依赖裁→可注入5/5但里程碑仍locked；全解锁裁→三里程碑unlocked但constructionAllowed/executionAllowed恒false（解锁/注入≠放行）。
- 实物：core 6218B sha256 0a6340d8；plan 622B；方案件JSON 9883B sha eaf66ac7（generatedAt随重跑变）；verify 3300B sha 894efc82，实跑两遍19/0（含校验器拒14类）；回归解锁更新20/0、零后悔更新14/0未破。
- 界面节1390B sha 93b666ed，守卫探针pass exit0后追加进驾驶舱1处，真按钮+localStorage；深查驾驶舱5048109B（并行增长报告时重数）重复元素id0、坏锚点0、section2837/2837平衡。改前快照/tmp/s4-unlock2-bak/。
- 边界：ruling=null executed=false executionAllowed=false constructionAllowed=false productionReady=false amount=null，金额全合成未接真账未部署，截图未做（装机须批准）。
- 待指挥官裁：v2三方对账与覆盖口径确认、P12/P3补预备与否、W1-W5注入序与正式执行确认、逐件注入字段定版、部分裁定登记落点；P5凭证/P11对外报James。
