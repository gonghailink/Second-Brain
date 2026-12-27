# 切流回滚演练 · S1 真施工（2026-12-27）

代码 `liudi-evac-rollback-drill-s1-1227`，S1。不自销账，待指挥官验收。只收尾、未弹新卡。
开工登记：ack 2026-12-27 07:42:35、taken 07:42:36 北京时间，真延迟 45.67 秒，latency_unknown=false，开工行 07:42:37。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、工作树脏 0；triad all PASS（registry=2）；REFERENCE 24,659B、「大白话直白问」子弹头 grep 命中 1、行126（08:00 窗再核）。

## 判定

撤离切流/回滚本地演练实物建成：单开关原子翻转、旧面只读冻结、回滚一步复原、双写检测、前置闸未归因>0 拒切，全部亲跑过。生产未切流，真状态仍 `missing_step6_commander_readback`，sellable=0、charging=false。本演练状态只在本地临时目录，不碰生产、不切真面。

## 实物

- 脚本 `wiki/scripts/evac_rollback_drill.py` 11,548B，sha256 `7af062675f3728769c1a700bf0dd19ba0e24aaf3112e4acb0584121b4b6e23e0`，py_compile 过。
- `judge_source` 单开关 `current|membership`：同目录临时文件 + fsync + `os.replace` 原子翻转，版本号每翻 +1。
- 两面恰一面可写且须等于 `judge_source`，另一面只读冻结（写拒）；翻转序：先冻旧面→翻开关→解冻新面，任一瞬间不双写（短暂零可写安全、双写不安全）。
- 双写检测：两面同可写/零可写/可写面≠开关，`check_invariant` 报错，切流同拒。
- 前置闸接 `evac_shadow_attr` 口径：`cutover(unattributed=…)` 或 `cutover(shadow_rows=…)`（内部调其 `evaluate` 数未归因），未归因>0 拒切且状态不变；不给闸输入 fail-closed 拒。
- 崩溃半写恢复：半写临时文件永不替换主文件，`recover()` 清残留 `.tmp-*` 并复核不变量，主状态完好。

## 自测亲跑真数

`--selftest` exit 0，**21/21 PASS**：init 冻结态、当前面写过/冻结面写拒、未归因>0 拒切+状态不变、影子行未归因计数=1 拒切、无闸输入拒、已归因计数=0 切过、切后旧面冻结/新面可写、重复切拒、回滚一步复原、回滚后会员面冻结、旧面数据往返不丢、双写检出+双写时切拒+修复后不变量恢复、崩溃残留临时文件清除+状态完好、版本号逐翻递增。
CLI 实跑（临时状态目录）：init→current v1；`cutover --unattributed 2` REFUSED exit 3；`cutover --unattributed 0`→membership v2；`rollback`→current v3；`state` 不变量过。

## 用法（指挥官裁切流时）

本地演练：`python3 wiki/scripts/evac_rollback_drill.py --selftest`；或 `--state-dir <本地目录> init|state|cutover --unattributed N|rollback|recover`。真切流仍须：影子真对账未归因=0（`evac_shadow_attr.py`）+ 冻结窗 + 生产 gw 面唯一操作人口径裁定 + 第6步回读，永不双写；本脚本不替代生产切流。

## 边界

本地脚本+自测+落本件，未碰生产、未切流、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
