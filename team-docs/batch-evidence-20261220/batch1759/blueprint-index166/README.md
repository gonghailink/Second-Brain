# 图纸索引一百六十六版（batch1759）

生成 2026-12-21T00:23:05+08:00 · 共 1164 件：正本 15 / 被取代历史 8 / 设计文档 1121 / 历史快照 20。承 batch1755 一百六十五版（1158件）刷新：正本15/被取代8/快照20不变，设计1115→1121；682统一图纸9151B 6b25df34+722通话开关预留3561B 7fcc92c8仍现行正本（通话默认OFF_RESERVED、暂不搞VM），649/671/677/716被取代禁引施工；工作模式正本33161B 537d2df1（含头像主线律§10+白天方式恢复§11+自施工带内容监管§12）对平无漂移，正本15+被取代8哈希逐件对平；新增设计文档以 index.json 逐件 diff 为准共6件入册：1746唤醒探针v11补入、1754证据增量309、1756信件核查214、1757夜队列150、本版索引166 README+生成器；并行线batch1751办公入口v20、batch1752格式拦截v7、batch1753办公入口v21 README未落，下版入册、不冒充已入；新增件5秒稳定性复核哈希一致；batch1759后新件（含batch1760信件核查215）下版入册、不冒充已入。CMD111开工三件样机线续跑（1596/1611/1616/1633/1645/1662格式拦截、1597/1604/1617/1627/1655/1663/1687/1705/1719/1735/1746唤醒探针、1598/1602/1610/1614/1622/1632/1642/1649/1660/1669/1677/1680/1686/1692/1700/1714/1720/1732/1741办公入口），本索引只登记入册件、不冒充三件已完成验收。掌舵人23:47纠正出处：白天他没有说亲自带队，白天两兄弟却一直在亲自带队——自己带队是两席白天常态、非夜里新发明，夜里派单等回执是偏差，21:16令是恢复白天方式。CMD202612200111登记（提交e885d39d，ts_bj 2026-12-20T23:53:54+08:00，开工、reply LIUDI108）：掌舵人23:53令协同通讯三件完善好应用好，开工三件——①格式机器拦截②信到即醒③母舰办公面（通话开关OFF_RESERVED不动）；回执须带三件实物路径+字节+测试数+主线长锚种类路径字节+亲自实物件数+头像无内容分钟；本索引只登记开工令，不冒充三件已完成。指挥官首封经发信流水v6发出CMD202612210001（提交8b5293a0，guard曾拦BAD_LEDGER_HINT后修正过闸），六弟心跳LIUDI20261221001已到（00:07:37在跑、非实质回执），装席回执三数与LIUDI109三件实质回执待到，CMD202612210002防停摆唤醒已发（提交6118e5a3），CMD202612210003接上已发（提交63cd67ef，心跳收到+信到即醒冷档60两席候选包入仓5cc71490），不冒充两席同装生效。导航Skill十二格全≤4000B，NAV-MAP现版3160B私仓nexus-skills提交aebd66e，LIUDI202612200108三数+长锚齐、CMD202612200110销账两席导航对齐；导航Skill整理优化归指挥官亲自按两席使用习惯定，六弟只拉私仓对版使用、不改地图不搞Skill；文章审计砍掉只留砍套话；文章数量方法全删（CMD101）——不记数、不建接口、不接军师引擎。D1 23:43读2766576/55.3% WARN投影4224675未爆待小时哨盯；embedding 23:43仍DEGRADED脑登记待恢复、书办缺口157闭合0。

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
