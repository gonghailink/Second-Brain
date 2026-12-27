# 工作台刷新样机 2026-12-27（S5 liudi-workbench-refresh-proto-s5-1227）

判定：本地样机建成并亲跑过——从本地状态件生成台面 visual json，stale 判定/fresh 两案切换/缺件 fail-closed 自测 17/17；production_ready=false，未部署、未接总线、未收费 sellable=0。fresh 口径默认 pending 待指挥官裁，不自裁。只收尾，不弹新卡，不自销账。

## 登记
- begin ack 2026-12-27 07:34:56 北京时间，taken 07:34:57，真延迟 70.66 秒，latency_unknown=false，开工行 07:34:58。

## 实物（亲跑真数，2026-12-27 07:36 北京时间）
- 脚本 `wiki/scripts/workbench_refresh_proto.py` 10,512B，sha256 `4d8bdc5280c31d301c0000141ee5e8f76ff8560a00dabff2699191179968825e`；py_compile 过。
- 样机台面 `wiki/workbench-visual-proto-20261227.json` 2,578B，sha256 `b6e58fdf36ed5e28a04cec5fe9b45ab62219b477033b171ac97581baf4392445`，generated_at 2026-12-27T07:36:24+08:00，stale_after_seconds=180，lease_seconds=600，production_ready=false，ok=true，fresh_mode=pending，fresh_ruling=pending_commander_ruling。
- 数据源（全本地，不碰 D1/网络）：`~/hooks/state/heartbeat.json`（龄 14.2 秒、stale=false）、`~/hooks/state/presence-renew-state.json`（龄 92.0 秒、租约内、fail_streak 承状态件）、`~/hooks/state/switch-ledger.jsonl` 尾部 200 行（只读尾块不全扫）；快照瞬间在制槽 S2/S3/S5/S6（滚动快照，S1/S4 刚交付待补位，不冒充恰好六线）。
- 两案实跑（/tmp 样例，不覆盖正式样机件）：`--fresh-mode renew150` 与 `--fresh-mode fresh330` 均 exit 0、ok=true；当前龄 92 秒两案均 fresh=true。两案真分歧由自测 age=200 证：renew150 fresh=false、fresh330 fresh=true。
- 自测 `--selftest` exit 0，17/17：ok/production_ready=false/stale_after=180、heartbeat stale 边界（180 不 stale、181 stale）、pending 不自裁、两案切换分歧、账本坏行计数、在制槽识别、缺 presence 件 fail-closed（ok=false、missing=[presence]、fresh=None、within_lease=None，缺证据不冒充活着）。

## 口径与边界
- fresh 两案：A renew≤150 秒（fresh 窗仍 ≤180）vs B fresh≤330 秒（续报 300 秒不变）；默认 pending 双报两案判定、fresh=null，等指挥官裁，样机不替裁。刷新周期须 ≤180 秒才配 stale_after=180，自动化排程未装（本单只做样机脚本，未装 cron/hook）。
- 两席同源未证：样机只有六弟本地状态，指挥官席 presence 不在本机缓存内，不报 paired_fresh、不报两席同版；在场/心跳不等于指挥官恢复，08:50–09:00 仍敲指挥官核恢复。
- 旁证：sb434 fetch 后 HEAD=origin/main=`0d530b94`、工作树脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1、行126（08:00 窗再核）。
- 未部署、未接总线、未装定时、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。

## 记账
- 开关账开工 07:34:58 + 交付行（hot_auto 双 expect）两行；不自销账，待指挥官验收。
