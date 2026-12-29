# 驾驶舱语言一按钮残口施工（S1真活，本地攒批交指挥官统一推）

判定：待补——本地施工亲测，未推仓未部署，facade_ready=false不变。
亲读：sb434 public/index.html 一按钮+12菜单在，菜单仅onclick toggle，无outside-click/Esc关闭；sb434 i18n.js applyLocale仍`sel.value=loc`残留1处（按钮写value无效）。stage push-stage-s1-langbtn i18n.js已清sel.value（0处）并同步label/aria-checked。
施工：push-stage-s1-langclose/src/lib/language-menu-close.ts 925B af15f426 纯核toggle/outside-click/Esc/ariaExpanded+DOM接线契约（document click查contains、Esc关闭回焦、hidden+aria-expanded同步）；测试language-menu-close.test.mjs亲跑node 7/7 pass。
推仓口径：指挥官远端重对齐index.html/i18n.js后同批接线，勿整件覆盖；部署后浏览器自测点外关闭/Esc关闭/切语言label。硬闸 sellable=0 charging=false price=null purchasable=false 三锁0/19 真数0/118。
