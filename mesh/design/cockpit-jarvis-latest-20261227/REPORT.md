# Cockpit Jarvis fusion dev v13 (local, 2026-12-27)

续开发（承 cockpit-jarvis12-20261227，掌舵人令：驾驶舱未开发完不部署）：
- 军师双势四层面：顶边军师钮；junshiLayers 四层（个人判官/普通公司/上市公司/国家八维），团队内部面、永不公开（teamInternal=true、public=false）。
- 证据闸：junshiAssess 只认带来源标签的数字，无标签数拒绝并计数（untaggedRejected）；≥3 路带标签证据判定过、1–2 路待补、0 路不过，缺信号明标不捏造。
- 观势问答面：guanshiAsk 本地预览，命中也只给待补（须三路三角后才下结论），空问拒；命令面新增 junshi（runCommand 映 junshiBox）。
定版口径不变：Jarvis × dynamic glass × living brain；顶边 🧠Nexus Prime+时钟/日期/天气；中心大脑永不换；星=知识点、无装饰环；矩阵社交输入钮锁显+每日解锁提醒；默认主人、默认英文中文可选；会议/开发模式；双群 office/dev；十二图两类；BYO-Key 一输入口用户层；管理员超集；个人中心/数据主权/通知/市场与商店分开；工作台 6+1 证据闸；意义检索全语言网关预览；会员购买同源 `/cockpit/membership`，收费关，客户端零外露会员/总线地址。
边界：本地开发，未部署、未推仓，军师/观势未接总线引擎（wiredToBus=false、sellable=false 明标），charged=False，sellable=0，deployed=False，真数未翻（会员0/15、军师0/31、语义0/68、备份0/4）。
