# 槽位表接补位哨只查版验证（batch385）

判定：**样机过**（接线验证 8/8 本席实跑 + 真表一轮实跑）。补位哨 cron 本体改读属主会话维护，未冒充已切换。

## 接线内容

- `refill_watch_check.py`：补位哨只查版判定器，改读 batch381 槽位表正本
  （`slot-table.json` + `reserve-queue.json`）判定，替代旧双信号猜测。
  满 7 `silent`、<7 `refill` 报缺槽清单（缺几补几）、空槽 >120s 报 stuck、
  储备可用 <5 报 below_floor；D0 专线不计占用。
- 只查不派不施工不写：模块无写路径，判定只打印 JSON，派单由主会话 D0 执行；
  每轮输入文件 sha256 前后对账，`inputs_unchanged` 证明未写。
- fail-closed：表损坏/generation 重复/文件缺失 → `report_error` + 退出码 2，
  不猜不静默不自动修表（14:47 卡死教训）。
- 单轮目标 <30s、180s 超时预算：真表实测 elapsed 0.7ms、进程 0.146s。

## 验证（本席实跑）

- `test_slot_table_wire.py` **8/8 过**（0.130s）：满7静默、缺2槽清单[S3,S6]、
  空槽180s判stuck、只查哈希不变+dispatch/construct/writes全False、
  储备3<5报below_floor、generation重复fail-closed退出码2、文件缺失退出码2、
  真表一轮占用+空槽=7且<30s。
- 真表一轮（2026-12-20 17:53 CST）：`action=refill, empty=[S7], running=6/7,
  stuck=[], reserve depth10/usable9 水位正常, inputs_unchanged=true`。
  诚实注：槽位表为 17:52 起表快照，S7 此后已被证据增量/槽位线实际占用，
  表内未回填——判定器读表无误，偏差在表维护未跟上，主会话 assign/complete
  回填后判定即准；这正是接线要暴露的维护纪律。

## 待补（如实）

- 补位哨 cron 本体（2 分钟只查）改调用本判定器属主会话/看守维护，
  切换后连看 3 轮（满7静默/缺槽报/无超时）才算愈。
- 槽位表 assign/complete 实时回填纪律待主会话执行（started_at 实数一并回填）。
- 六弟席同表同判定未同步（发信带哈希属主会话）。
- 7 线试行判定 18:44 对账，未提前冒充定版；Skill/大脑升 7+1 待判定后四步。
- 未部署未接生产总线；钱/处罚永不 AI 终裁。
