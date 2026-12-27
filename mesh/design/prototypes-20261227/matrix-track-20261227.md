# 矩阵开关追踪 · 三面两判（S3 · liudi-matrix-track-s3-1227）

判定：矩阵开关三面两判仍在、未统一——entitlement 纯逻辑面 OFF_RESERVED 全关含管理员，后端 canUseVerdict / authorize+matrixTierGate 两面管理员直通无 reserved 检查。A案本地补丁判定亲跑复验 20/20，待指挥官裁 A/B 落字；本体未改、未套补丁、未部署，sellable=0、charging=false。不自销账。
接单 ack 2026-12-27 09:47:14、taken 09:47:15 北京时间，真延迟 24.69 秒，latency_unknown=false，开工行 09:47:17。

## 仓头亲核
- sb434 fetch 后 HEAD=origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8 prototypes pushed），与派单仓头一致，工作树干净。
- 今日信件 CMD433/434/435 + LIUDI076–082，08:50 敲席与 09:30 二敲后截至仓头无指挥官回信、无新 CMD，矩阵 A/B 裁定未到。

## 三面两判追踪表（本体亲核，2026-12-27 09:47）
| 面 | 位置 | 现判 | 与定版注释关系 |
|---|---|---|---|
| ① entitlement 纯逻辑 | `src/lib/entitlement.js:46` matrix_social `reservedOff:true`；:175/:232 `reservedOff && switchState!=='on'` 回 off_reserved | OFF_RESERVED 全关含管理员、grant 休眠 | 与头注释「唯一例外 matrix_social：开关面优先于管理员直通，全关含管理员」一致 |
| ② 后端 can_use | `src/lib/cockpit-ui-backends-batch10.ts:323` canUseVerdict，:332 admin `allowed:true/admin_superset_no_membership_gate` | 管理员直通，无 reserved 检查 | 与①冲突 |
| ③ authorize + 写面 | `src/lib/cockpit-ui-backends-batch11.ts:286` authorize admin `admin_superset`；:161 matrixTierGate 经配额探针放行建群/加成员/发帖写面 | 管理员直通，无 reserved 检查 | 与①冲突；只补②不够，写面须同闸 |
- 本体 `reservedOffGate` grep batch10=0、batch11=0，A案补丁未套入本体，三面两判原样在。
- 生产真判未亲核，不称开关已全关或已开；影子变体 diff16 全归因 RESERVED_OFF_FACE（撤离影子 08:26），与本分歧同源。

## A案补丁状态（待裁）
- 补丁 `wiki/matrix-fix-A-20261227.patch` 3,648B sha256 `c0022f4c…ccea`，判定脚本 `wiki/scripts/matrix_fix_check.mjs` 6,882B sha256 `42e7524a…9b4c`，与 matrix-fix-patch-20261227.md 登记逐数对版。
- 本单亲跑复验 exit 0：**selftest 20/20 sellable=0 price=null**——三面 reserved 闸都在管理员直通/配额探针之前，OFF_RESERVED 全拒含管理员，开关 on 后管理员/member+grant 过，坏 switchState fail-closed，RESERVED 清单与 entitlement 一致。
- A案口径：开关面优先、全关含管理员，与现行定版注释一致，主席倾向 A。裁 A → 唯一操作人套补丁进仓 → typecheck+原口径测试全绿 → 部署后管理员三面回读（off 全拒 off_reserved）→ 指挥官验收销账。
- B案（管理员豁免）只写不施工：须明文改 entitlement 头注释与判定序，不许只改后端不改注释；裁 B 则 A案补丁作废、另出 B案补丁。内部两群与矩阵社交分开，不混账。
- 开关真开另走法律审核+首收裁（掌舵人保留域），本追踪不预开。

## 边界
- 只做追踪表+亲核证据，未改本体、未套补丁、未开开关、未建群、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
- 旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep=1。
- 开关账开工 2026-12-27 09:47:17 北京时间 + 交付行（hot_auto 双 expect）；不自销账，待指挥官裁 A/B+验收。
