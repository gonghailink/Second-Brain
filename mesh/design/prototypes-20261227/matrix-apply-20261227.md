# 矩阵 A 补丁套用准备实测（S2 · liudi-matrix-apply-s2-1227）

判定：套用准备就绪——补丁对当前本体干净副本 dry-run+实套+反向回滚 dry-run 全过，判定 20/20；本体未改、真数未翻，sellable=0、price=null、charging=false。不自销账，待主席验收。
开关账 begin ack 2026-12-27 13:32:30、taken 13:32:31 北京时间，真延迟 21.24 秒，latency_unknown=false，开工行 13:32:32 落账两行齐；交付行未投不冒充。

## 套用准备实测（仓头 a98fdebf）
- 补丁 `matrix-fix-A-20261227.patch` 3,648B，sha256 `c0022f4c…ccea`，与 S1 登记一致。
- 本体两文件套前哈希：batch10 `2625307d…7094`、batch11 `0d6e2476…b917`；entitlement.js `cf1fba2a…f644`（A 案口径源，不在补丁内）。
- 干净副本 /tmp/matrix-apply：`patch -p1 --dry-run` 过、实套过，套后 reservedOffGate 命中 batch10=2、batch11=3；`patch -p1 -R --dry-run` 回滚预演过（ROLLBACK_DRYRUN_OK），回滚路径通。
- 本体套后复核哈希与套前逐字一致、reservedOffGate 命中 0/0，本体未动、补丁未套入。
- 判定亲跑：matrix_fix_check.mjs exit 0，20/20 sellable=0 price=null（三面闸在管理员直通/配额探针前、OFF 全拒含管理员、坏 switchState fail-closed）；matrix_code.py 10/10 OFF_RESERVED。

## 套用施工序（裁 A 后唯一操作人）
1. 主席裁 A 落字（倾向 A：开关面优先全关含管理员；指挥官降智期主席身兼两职可裁）。
2. 唯一操作人对本体两文件套补丁，套后 grep reservedOffGate=2/3、哈希登记。
3. typecheck+相关测试全绿（本次副本无工程上下文未编译 TS，套入时必跑）。
4. 部署后三面回读：管理员 can_use/authorize/matrixTierGate 在 OFF 时全回 off_reserved，才销账；红则反向补丁回滚（已预演通）。
5. 开关真开另走法律审核+James 首收（保留域）；内部两群与矩阵社交分开，内部不设权限不等于矩阵对外开放。

边界：只做副本套用准备实测+落件，未改本体、未开开关、未部署、未收费、未推仓、未发信、未碰 D1/凭证、未删件。
