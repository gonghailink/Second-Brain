# 工作台刷新准备 2026-12-27（S3 liudi-workbench-space-s3-1227）

判定：两席工作台刷新判定脚本+刷新包建成并亲跑自测 16/16；刷新包真数显示仓内两席 presence/tasks 全部 stale 且出 600 秒租约，paired_fresh 两案均 false，不报实时对齐；production_ready=false、未部署、未接总线、未收费 sellable=0。不自销账，待指挥官验收。

- 开工登记：ack 2026-12-27 08:54:46 北京时间、taken 08:54:47，真延迟 18.08 秒，latency_unknown=false，开工行 08:54:49。仓头亲核：sb434 fetch 后 origin/main=`e1f8e23c`（batch5 prototypes pushed），与派单仓头一致，工作树干净。旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep 1。
- 实物：判定脚本 `wiki/scripts/workbench_space_refresh.py` 10,306B，sha256 `f5b3f256b851915c2dbfccdd46255a4fb868ce928c56a487bec390de365195dd`，py_compile 过；刷新包 `wiki/workbench-space-refresh-20261227.json` 3,644B，sha256 `6fcd840e0c31b60351a41577b9d9a8bd57d3cb265e07e25e31b95a63aa0158f5`，generated_at 2026-12-27T08:55:58+08:00，schema `workbench.space.refresh.v1`，stale_after_seconds=180、lease_seconds=600、production_ready=false、deployed=false。
- 数据源（全本地/仓内只读，不碰 D1/网络）：仓内 `mesh/workbench/presence-{liudi,deeprhys}.json` + `tasks-{liudi,deeprhys}.json` 四件；本机 `~/hooks/state/heartbeat.json`、`~/hooks/state/presence-renew-state.json`。缺件/坏件 fail-closed：ok=false、paired 判定 None，缺证据不冒充活着（自测覆盖）。
- 在场/租约真数（08:55:58 快照）：六弟 presence at 08:06:18、龄 2,980.1 秒，stale=true、within_lease=false、fresh 两案均 false（仓内 presence 件 08:06 后未再更新）；指挥官 presence at 2026-12-25T22:42:00、龄 123,238.1 秒，stale=true、within_lease=false、fresh 两案均 false。paired_fresh_renew150=false、paired_fresh_fresh330=false、paired_within_lease=false。本机侧六弟活着有据：heartbeat 龄 20.1 秒 stale=false；presence-renew last_ok 08:54:58、龄 65.8 秒、租约内、fail_streak=0——即六弟本机心跳新鲜，但仓内台面件没跟上刷新，台面 stale 不等于席位停摆，也不等于指挥官恢复。
- 任务板五态（todo 待办/doing 在制/review 待验收/done 已完成/blocked 卡点；queued/pending-main-seat→todo、running→doing、done-pending-verify→review、未知状态 fail-closed 计 blocked 并点名）：六弟板 at 2026-12-25T22:20:48、龄 124,510.1 秒 stale，共 2 件，todo1/review1；指挥官板 at 2026-12-26T07:09:59、龄 92,759.1 秒 stale，共 8 件，todo2/doing1/review1/done3/blocked1；两席合计 10 件，todo3/doing1/review2/done3/blocked1，未知状态 0。两板均为旧快照，计数只证板面存量、不证当前在制真况。
- fresh 口径默认 pending 双报（A renew≤150 秒 fresh 窗 ≤180 vs B fresh≤330 秒），fresh_ruling=pending_commander_ruling，不自裁；本快照两席龄均远超 330 秒，两案判定一致 false，无分歧样本。承 S5 刷新样机（workbench_refresh_proto 自测复跑 17/17）口径：stale_after=180、lease=600、production_ready 恒 false。
- 亲跑：`python3 scripts/workbench_space_refresh.py --selftest` exit 0，`selftest 16/16`（两案分歧龄 270、五态计数、未知状态 fail-closed、tasks stale 标、缺 presence 件 fail-closed、production_ready/deployed 恒 false）；无参生成刷新包 exit 0，ok=true（四件齐全可解析，stale 是判定结果不是生成失败）。
- 下一步（等指挥官排格/验收）：两席 presence/tasks 件刷新节律入仓（六弟 presence 08:06 后未更、任务板停 12-25，指挥官两件停 12-25/12-26）；fresh 两案落字；刷新自动化排程（周期须 ≤180 秒才配 stale_after=180）未装，本单只备判定+刷新包；Space 台面部署须唯一操作人施工+回读，未部署不冒充上线。

边界：只做本地判定脚本+刷新包，未部署 Space、未改仓内本体、未接总线、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
开关账开工 2026-12-27T08:54:49+08:00 北京时间 + 交付行（hot_auto 自动）；交付走 hot_auto deliver 带双 expect，不自销账。
