# 信到即醒 v4 · fetch 触发段样机（远端新提交探测）

判定：**fetch 触发段样机过（轻探省 fetch/diff 分流/脏树闸/失败退避/重启不重唤醒全实测）/ 未接生产，不冒充真实时**，测试 **11/11 过**（本席实跑），凭证扫描 0。

承 batch1617 v3（账本目录 inotify 13/13）：v3 只通「信已落本地账本之后」；v4 补 GitHub 推送 → 本地 pull 这一段的触发判定，两段拼起来才是完整链：ls-remote 轻探 → fetch → diff 分流 → 干净才 pull → 文件落账本目录 → v3 inotify 唤醒。

## 实物
- `comms_wake_probe_v4.py` 12,274B：`git ls-remote` 查远端 HEAD 与状态档比，未变不 fetch；变了才 fetch，`diff --name-status old..new` 只看 `mesh/events/**/*.json`，`git show` 读远端 blob 分流（不 checkout、不碰工作树）；`pull_if_clean` 脏树拒绝、干净 ff-only；失败计数连续 3 次告警+指数退避封顶；状态档落盘重启不重复唤醒。
- `test_comms_wake_probe_v4.py` 5,183B：11 例（blob 分流 1 + 触发 9 + 测量 1），本地 bare 仓 + peer/watcher 双 clone 模拟。

## 分流口径（与 v3 同）
- 对方实质信 → `wake_after_pull`；心跳 → 只登记不唤醒；自家 CMD → 忽略；坏信（JSON 坏/id 不符/凭证字段）→ 死信不唤醒；同号修改 → `overwrite_alert`（LIUDI098/105/106 偏差机器当场报，探测段在 pull 前就能报）。
- 探测段不落文件：实测 pull 前本地无信、pull 后落盘，证明两段分工不重叠。

## 实测（同机本地 bare 仓模拟，2026-12-20 23:58–23:59 CST 本席实跑两轮）
- 探测延迟（ls-remote+fetch+diff+show，n=10/轮）：median 515–556ms / p95 717–1,101ms。照实说：同机文件系统数且两轮波动大（共享 CPU），不是 GitHub 跨网数；预算口径按图纸送达 <10s、探测段 <5s 判定。
- 无变化轻探成本（只 ls-remote，n=10/轮）：median 106–226ms，fetch 跳过 10/10——轻探省的是传输与 diff，不是零成本。
- 现行 2 分钟轮询期望约 60s/最坏 120s 是模型值非实测；探询间隔加密能把期望延迟压下来，但 GitHub 限流/认证成本未测，不冒充已解决。

## 诚实边界
- 真实时仍需 webhook/门铃推送（统一图纸 F3）；本样机是「轮询加密」路线的现成件，`realtime_claim=false` 写死，测试守住。
- 未接生产：现行仍信即门铃 2 分钟轮询；接法 F3 双路（webhook 主、fetch 探询+轮询后备），间隔与限流实测后再定。
- 脑登记待 embedding 恢复；判定 2026-12-25 随协同通讯一并对账。
