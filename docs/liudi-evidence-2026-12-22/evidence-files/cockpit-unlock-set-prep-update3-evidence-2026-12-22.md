# S6 驾驶舱解锁集预备更新 v3 证据 2026-12-22
停刷模板真功能，待指挥官验收，不自销账。只备方案更新，不部署、不装机、不真跑全量、不代审、不定价。
缺口：零后悔预备已更新第2轮（T2现查3839/差+33、执行门双源对版5/5、解锁七前置过期2件），解锁集v2仍引干跑原件旧数3835/差+29且未回链第2轮字段。本件补三处。
- T2数取零后悔更新calibreDrift现查3839（stored3835留痕），差+33自洽校验，calibreResolved=false待G11裁，不垫平不真跑，批次516域
- 回链updateRound=2：gateCrossCheck checked/matched 5/5 mismatches=[]、unlockPrereqStale 2件、prevUpdate留痕；校验器新增拒隐藏双源错位/错位在场报绿/前置过期计数错位
- 前置新鲜度：与已存v2方案件登记比对，过期2件（晨包件、零后悔更新件，随六线交付漂移自指过期如实登记）
- 五闸全pending未解锁，prepBuilt 5/5未执行，执行门5件executionAllowed恒false，解锁/注入≠放行
实物：core cockpit-unlock-set-prep-core.mjs 13298B sha 4bbdcc23；方案件14242B sha a3b2463c（version3，生成器实跑）；verify 5026B sha 1ae58a16 实跑两遍37/0（原31+新6），记账后回读复跑见开关账；回归零后悔30/0未破；界面节1126B sha 48c397d0原地同步耐久口径，守卫拒既有id重复追加exit2预期；深查驾驶舱5046719B（并行增长报告时重数）、本节1处、重复元素id 0、坏锚点0、标签平衡。改前快照 /tmp/s6-unlock-v3-bak/。
边界：ruling=null executed=false deployAllowed=false productionReady=false selfClosed=false installDone=false fullRunDone=false calibreResolved=false amount=null。
待指挥官裁：五闸逐项字段定版、T2口径（现查漂移数/3806）与分域分组、部分裁定登记落点、裁定过期天数、预备五件开工确认；G12法律verdict与定价归James。
