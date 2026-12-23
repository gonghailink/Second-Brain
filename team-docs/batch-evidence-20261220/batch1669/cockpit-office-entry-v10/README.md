# 驾驶舱办公入口 v10 · CMD111 三件整合演示样机（batch1669）

判定**三件整合演示过 / 未部署**，测试 **10/10 过**
（本席实跑 unittest），凭证扫描 0 真命中（命中仅拦截器
正则定义与测试合成假串夹具）。承 batch1660 v9 镜像追平。

## 三件串成一条流水
掌舵人 2026-12-20 23:53 令完善应用的三件，此前各是
单件样机；本版原样带入三件（哈希与源批对平）串流水：
1. 格式机器拦截 `comms_format_guard.py` 9,196B
   `47b2317d…`（batch1645 v5）：信进门先 validate，
   拦下不落账本、不唤醒、不入办公面；
2. 信到即醒 `comms_wake_probe_v5.py` 8,373B
   `f80ded9c…`（batch1655 v5）：过关信落 sim 账本后
   note_activity 收紧探询节律（冷 120s → 热 10s），
   try_probe 记探询/fetch 账；
3. 母舰办公面 `cockpit_entry_v8.py` 10,629B
   `ee4bfafd…` + `cockpit_entry_v9.py` 6,050B
   `d6f257f7…`（batch1660 v9）：过关信逐封进 overlay
   审计，local 主写 + git 镜像双写，断镜像入队追平。
新件 `cockpit_entry_v10.py` 6,382B 只做编排
（OfficePipeline.receive/report + run_demo 剧本），
不改三件一字。

## 实跑演示（sim/ + demo-output.json 3,524B，本席一手）
开工好信 accepted/dual_ok/节律 10s → 心跳带实质坏信
blocked HEARTBEAT_CARRIES_SUBSTANCE（不唤醒、探询账
不增、不入 overlay 审计）→ 同号覆盖 blocked
OVERWRITE_SENT_LETTER → 断镜像连收 2 信
mirror_failed_degraded 入队 → catch_up 中断 partial →
续跑 caught_up → 再跑 noop。终局 accepted 3 封
（0001/0003/0004）、blocked 2 封、探询/fetch 各 3、
verify equal=true、ledger_versions=3、commits=3、
clean=true、gaps=[]、deployed=false。
测试覆盖：好信全流水、坏信三不（不落账/不唤醒/
不入办公面）、覆盖拦、缺字段拦、疑似凭证拦、断镜像
入队追平、坏信不进审计、演示终局、探询账只记过关信、
源码无凭证材料。

## 边界
只写本目录 sim/ 与临时目录；不接生产账本仓、不 push、
不部署、零 D1 写、零新凭证；信封 unsigned_reserved。
整合的是本地样机流水，不等于生产接线：两席同装、
信到即醒生产段（webhook/门铃 F3）、驾驶舱面接线、
签名按 batch682 序列与保留域；判定 2026-12-25；
脑登记待 embedding。通话 OFF_RESERVED，聊天仍
polling_2min，realtime_claim=false 不冒充真实时。
