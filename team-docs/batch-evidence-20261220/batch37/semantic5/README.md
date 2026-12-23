# 数据语义五 (batch37 第3线, 2026-12-20)

语义数据层第五片: 四层真串联管线。import semantic1 目录卡 /
semantic2 检索 grounding / semantic3 双路判定 / semantic4 盲测
评估台真器官, 不重写。

- `semantic5.py`: ingest 入层同步入索引 (幂等去重不重复入索引)、
  ingest_many 逐条隔离坏条目带因; judge_metric 观测必须指向已入层
  卡 (无卡观测拒绝, 防凭空数字), 判定登记 card 叠加表; answer
  grounding 回答叠加判定面——引用卡落在「不过」判定或到期未复核
  判定里整答降待补并标冲突/到期卡, 无证据拒答承 semantic2;
  blind 适配 semantic4 (判定中英映射, 语料门/假引用/回归闸原口径);
  health 报卡/索引对齐/到期复核数; checkpoint 包哈希快照,
  篡改拒恢复, 恢复重建索引与去重表; audit_drain 确定性 event_id
  游标增量幂等。
- `test_semantic5.py`: 10/10 过 (入层对齐幂等/批量隔离/无卡观测拒/
  grounding 过/无证据待补/背离叠加降级/到期叠加降级/盲测适配+
  语料门/检查点恢复+篡改拒/审计排水游标)。

判定: 样机串联过。待补: 真语料 (9 类官方源 batch10) 与 32 题真
盲测同口径重跑 (旧基线 ok15/待补17)、真嵌入/nemotron 重排经 gw
总线、十七类正本表对齐、扩展维至 24、判定叠加表与审计落统一
账本/D1 化前读写预算、到期复核闹钟挂 cron、生产时点保留。
未部署未接生产总线。
