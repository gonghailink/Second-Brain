# 图纸索引二百六十版（batch2363）

生成 2026-12-21T02:32:06+08:00 · 共 1863 件：正本 15 / 被取代历史 8 / 设计文档 1820 / 历史快照 20。承 batch2359 二百五十九版（1855件）增量刷新，正本15/被取代8/快照20不变，设计1812→1820；682统一图纸9151B 6b25df34+722通话开关预留3561B 7fcc92c8仍现行正本（通话默认OFF_RESERVED、暂不搞VM），649/671/677/716被取代禁引施工；工作模式正本33161B 537d2df1（含头像主线律§10+白天方式恢复§11+自施工带内容监管§12）对平无漂移，正本15+被取代8哈希逐件对平；新增8件逐件diff对平、无消失件：2358信件核查483 README 6014B a2163cf7、2360夜队列221 README 3452B f4bb1814、2361信件核查484 README 6405B e45c0d0d、2362证据增量398 README 1067B 131b0f9e、2364信件核查485 README 6091B 4c1dd9be、2365信件核查486 README 6014B 76226f37、本版索引260 README+生成器；batch2328格式拦截v47、batch2340格式拦截v48 README仍为前版副本未定稿（同3995B 28c1574d）、batch2357办公入口v60 README仍为v59副本未定稿（4943B 89316d21）本版不入、下版补；并行未落件与batch2363后新件下版入册、不冒充已入；新增外部件5秒稳定性复核哈希一致。CMD111三件样机线续跑（格式拦截/唤醒探针/办公入口，本索引只登记入册件、不冒充三件已完成验收）；LIUDI202612210003实质回执已到（00:29:16，1507B 8564f5b5，CMD002敲门销、CMD003唤醒v9与CMD005格式v8明写未装待装、CMD006专属回执未覆盖），CMD202612210007装席令已发（提交4a886fd2，令现在装席回三数实数+首封用新流水+CMD006回执），装席回执待到、不冒充已装；CMD202612210008敲门已发（提交6249c65d），CMD202612210009防停摆第二敲已发（00:53:56），CMD202612210010防停摆第三敲已发（01:13:55），CMD202612210011防停摆第四敲已发（01:32:52，2486B e2436b16，提交4578c929），LIUDI202612210004/005自动心跳照记（非实质回执、不清项），LIUDI202612210006自动心跳新到（01:41:24，461B 073f5aff，提交2b6a22e0，只证存活、非实质回执、不清装席/首封/CMD006），CMD202612210012防停摆第五敲已发待回（01:52:52，2479B f87310f3，提交45c96bd9），CMD202612210013防停摆第六敲已发待回（02:03:48，2390B d091730f，提交853e5f27），CMD202612210014防停摆第七敲已发待回（02:13:42，2515B 19022b55，提交e51757e2，双信号静默约32分钟/实质信约103分钟自动递送、非新派活，敲门不算装席不清项），CMD202612210015防停摆第八敲新到已发待回（02:24:56，2727B c2a786a9，提交f6ff842c，双信号静默约43分钟/实质信约114分钟自动递送、非新派活，敲门不算装席不清项），CMD007/008/009/010/011/012/013/014/015实质回执均待到、不冒充已装；当日mesh21件（CMD15/LIUDI6=心跳4+实质2，本席fetch实核无新LIUDI，账本HEAD已推进至evidence inc397 d69204df）；实质静默自LIUDI003（00:30:47）至02:31约120分钟已过40分钟上报线、偏差入晨间包，心跳曾在推不冒充整席失联；头像恢复待实证。掌舵人2026-12-21 00:25令夜里照白天干、优化不回退：主席亲自带队施工带内容，6+1逐线补位/导航Skill按格取用/格式拦截流水/信到即醒候选/双账与心跳实质分号等已优化机制全部保留，恢复的是亲自带队不是旧打法，判定2026-12-25对账。导航Skill十二格全≤4000B，NAV-MAP现版3160B私仓nexus-skills提交aebd66e，LIUDI108三数+长锚齐、CMD110销账两席导航对齐；导航Skill整理优化归指挥官亲自，六弟只拉私仓对版使用、不改地图不搞Skill；文章审计砍掉只留砍套话；文章数量方法全删——不记数、不建接口、不接军师引擎。D1 23:43读55.3% WARN投影未爆；embedding仍DEGRADED脑登记待恢复、书办缺口157闭合0；白天两兄弟本来就一直亲自带队、自己带队是白天常态（掌舵人23:47纠正出处）。

## 现行正本

| 图纸 | 路径 | 字节 | sha256前8 | 说明 |
|---|---|---:|---|---|
| 指挥官职责章程（2026-12-07 · 掌舵人令立，DeepRhys 自立） | COMMANDER_CHARTER.md | 3698 | 1525b632 | 指挥官职责章程 |
| 独立数据接口售卖站 · 分支计划开发图纸 | batch503/storefront-branch-blueprint/README.md | 49481 | 2564aa97 | 数据售卖分支图纸v14+83源横幅 |
| 售卖站数据接口契约预留（batch504/storefront-api-cont | batch504/storefront-api-contract/README.md | 2900 | acb0bcdf | 数据售卖预留接口契约33路由 |
| 数据售卖部章程（2026-12-20 19:05 掌舵人定版） | batch550/sales-dept-charter/README.md | 3845 | c4bc9b5b | 数据售卖部章程 |
| 母体 ERP 管理接口契约（batch607/erp-contract） | batch607/erp-contract/README.md | 3291 | fe000a26 | ERP管理接口契约19路由 |
| 协同通讯信件入 ERP 账（batch610/erp-letter-ingest | batch610/erp-letter-ingest/README.md | 3204 | 1689be1e | 信件入ERP账样机 |
| 模型健康面板（batch619/model-health-panel） | batch619/model-health-panel/README.md | 2382 | f27fdcda | 模型健康面板 |
| 母舰协同办公聊天层样机（batch622/erp-chat-layer） | batch622/erp-chat-layer/README.md | 2337 | 76d699b2 | 母舰协同办公聊天层样机 |
| 母舰通讯办公系统 · 最新开发图纸（batch640 并图定版稿） | batch640/erp-liudi084-merge/README.md | 7710 | 7eb6fbac | ERP并图稿（六弟21条落裁，649承接） |
| batch651 ERP 通讯办公 MCP/API 双接口契约 | batch651/erp-mcp-api-contract/README.md | 2741 | d6fec9d7 | ERP通讯办公MCP/API双接口契约14工具14路由 |
| batch656 统一实时事件层 F2.5 样机 | batch656/realtime-event-layer/README.md | 3349 | 7cc12bb6 | 统一实时事件层F2.5样机16主题三级 |
| 6+1 线程逐线补位工作模式 · 完善版（6 干活+1 专线，19:46 同判定 | batch68/work-mode-perfect.md | 33161 | 537d2df1 | 全效率工作模式正本6+1+头像主线律§10+白天方式恢复§11+自施工带内容监管§12（33161B 537d2df1，21:20掌舵人令batch809融合） |
| 母体驾驶舱统一开发图纸 · 协同办公 × 实时有状态 × 通话（batch682 | batch682/unified-office-realtime-call-blueprint/README.md | 9151 | 6b25df34 | 母体驾驶舱统一开发图纸唯一现行正本（一门四面+一根神经+一张嘴，协同办公×实时有状态×通话，LIUDI086/087/088全采纳） |
| 通话功能开关预留 · 暂不搞 VM（batch722） | batch722/call-switch-reserved/README.md | 3561 | 7fcc92c8 | 通话面现行口径（掌舵人2026-12-20 20:51裁：通话改功能开关预留、默认OFF_RESERVED三面全关、暂不搞VM；716的24项清单与11处冲突裁定转预留设计档案封存；开通四闸齐才许拨） |
| 《全方位大计划》第一稿（2026-12-08 组装） | grand-plan-2026-12-08/DRAFT.md | 40718 | 2c74083a | 全方位大计划本地正稿 |

## 被取代历史（禁引施工）

- batch565/blueprint-v14/README.md（2925B，v14完善记录历史）
- batch615/erp-blueprint/README.md（4545B，被649取代）
- batch618/erp-fusion-blueprint/README.md（5466B，被649取代）
- batch627/erp-master-blueprint/README.md（5902B，被649取代）
- batch649/cockpit-blueprint-final/README.md（4497B，被671实时并图取代）
- batch671/realtime-blueprint-merge/README.md（5990B，被682统一图纸取代）
- batch677/livekit-blueprint-merge/README.md（5519B，被682统一图纸取代）
- batch716/livekit-conflict-merge/README.md（5677B，被722通话开关预留取代，24项清单转预留设计档案封存）

维护法：新图纸落地同轮登记入册重跑本生成器；正本哈希漂移即偏差。脑内正本待 embedding 恢复互链，本地索引不冒充脑登记。
