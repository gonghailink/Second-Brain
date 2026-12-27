# cockpit-jarvis17-20261227

驾驶舱全息贾维斯照图纸续开发（本地，未部署）。承 v16 全息层，掌舵人定版：全息贾维斯才是驾驶舱，中心大脑是旋转的。

新增真生效（node 实跑）：
- 中心大脑真旋转：#core 内 .brain-spin brainSpin 24s linear infinite 360°，外层 pulse 保留，prefers-reduced-motion 停；setBrainSpin 开关+周期钳制 4-120s，与 skin.rotation 联动，centreBrain=never_swapped；
- 七语总设置：LANGS7 en/zh/es/de/fr/ja/ko 入 I18N（新五语核心词本地化、余项英文回退明标），setLanguage7 非法拒，默认英文不变；
- 每日解锁提醒自动触发：initDailyReminder 页面初始化调用，同日去重、次日再发；
- 会员地址面板不明文外露：Store 面板改显收费关文案，不再显示同源路径；
- 命令面新增 brainspin。

定版不变：Jarvis×动态玻璃×活大脑、中心大脑永不换、星=知识点无装饰环、矩阵社交 Off·reserved 灰锁、默认主人/英文、会员同源内购买、收费关、左栏六大类/右栏四档图表/设置显示总入口保留。

边界照实：本地开发，未部署（驾驶舱未开发完不部署）、未推仓，全息为浏览器预览层、无真硬件，charged=False、sellable=0、deployed=False，真数未翻（会员0/15、军师0/31、语义0/68、备份0/4 = 0/118）。
