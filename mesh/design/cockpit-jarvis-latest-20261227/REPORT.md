# cockpit-jarvis27-20261227

驾驶舱全息贾维斯照图纸续开发（本地，未部署）。承 v26，深化内部两个群公告与决策板（办公群+开发群分开不混、掌舵人双群可见、不经掌舵人转话）。

新增真生效（node 实跑）：
- 公告 postGroupAnnouncement/ackGroupAnnouncement/groupAnnouncementBoard：成员可发、非成员/空文/public 拒，公告带回执 pending、全员回执 allAcked，双群分别计数 mixed=false；
- 决策板 recordGroupDecision/groupDecisionBoard：决策明标 pending_brain_write、written=false 不冒充入脑，待入脑数实算；
- 界面新增内部两群公告·决策板玻璃面；命令面新增 groupannounce（共23件）。

定版不变：全息贾维斯才是驾驶舱、Jarvis×动态玻璃×活大脑、中心大脑旋转永不换、星=知识点无装饰环、矩阵社交 Off·reserved 灰锁、默认主人/英文、会员同源内购买地址不外露、收费关、左栏六大类/右栏四档图表/设置显示总入口、内部两群分开不混、五灯一门四面、ERP 半自动三档。

边界照实：本地开发，未部署（驾驶舱未开发完不部署）、未推仓，charged=False、sellable=0、deployed=False，真数未翻（会员0/15、军师0/31、语义0/68、备份0/4 = 0/118）；总线撤退仍 local_ready_production_not_cut，不冒充已撤退。
