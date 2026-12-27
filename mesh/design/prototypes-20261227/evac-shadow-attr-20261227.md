# 影子差异归因闸 · S1 真施工（2026-12-27）

代码 `liudi-evac-shadow-attr-s1-1227`，S1。不自销账，待指挥官验收。只收尾、未弹新卡。
开工登记：ack 2026-12-27 07:37:35、taken 07:37:36 北京时间，真延迟 75.88 秒，latency_unknown=false，开工行 07:37:37。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、工作树脏 0；triad all PASS（registry=2）；REFERENCE 24,659B、「大白话直白问」子弹头 grep 命中 1、行126（08:00 窗再核）。

## 判定

撤离切流前置闸本地实物建成：影子对账差异未归因 >0 时 `cutover_allowed=false` fail-closed；生产未切流，真状态仍 `missing_step6_commander_readback`，sellable=0、charging=false。本闸只做离线归因判定，不碰生产、不切流。

## 实物

- 脚本 `wiki/scripts/evac_shadow_attr.py` 7,853B，sha256 `8947ac5411ced5cc88b1e713b32b314c00f9807a202630d995f2578019e9e807`，py_compile 过。
- 输入 JSON（列表或 `{"rows":[...]}`），每行必填 `user/tool/current_verdict/shadow_verdict/reason`；差异行归因须带 `attribution_code`（非空、`[A-Z0-9_-]+`），否则记未归因。
- 输出一致/已归因（按归因码计数）/未归因计数 + 差异表（markdown 或 `--json`）；未归因>0 或总行数=0 时 `cutover_allowed=false`；缺字段/非法判定/归因码格式非法整批拒绝 exit 2，不产出放行结论；未归因阻断时 exit 3。
- 判定值归一：bool 或 allow/allowed/true/yes/pass/ok 与 deny/denied/false/no/fail/blocked。

## 自测亲跑真数

`--selftest` exit 0，**16/16 PASS**：
- 合成 728/704/24 形态（**明确合成、非指挥官真数，六弟未亲核其 728**）：total=728、consistent=704、diff=24、attributed=24（三归因码各 8）、unattributed=0、cutover_allowed=true（仅闸面）。
- 全一致 10/10 放行；未归因 1 件阻断并点名；部分归因仍阻断。
- 缺字段拒、空输入拒、非法判定拒、归因码格式拒；字符串判定归一；`rows` 包裹形态。
- CLI 实跑三例：未归因 exit 3 且表内标 UNATTRIBUTED；已归因 exit 0；缺字段 exit 2 fail-closed。

## 用法（指挥官真对账数据到后）

`python3 wiki/scripts/evac_shadow_attr.py <shadow.json>`（或 stdin），`--json` 出机读。真数据须指挥官影子对账原件（其称 728/704/24，六弟未亲核）；逐条差异填归因码后未归因=0 才满足切流前置之一，仍须冻结窗+回滚单开关+第6步回读，永不双写。

## 边界

本地脚本+自测+落本件，未碰生产、未切流、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
