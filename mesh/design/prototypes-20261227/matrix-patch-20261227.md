# 矩阵 A 案补丁副本实测（S1 · liudi-matrix-patch-s1-1227）

判定：A 案补丁在当前本体干净副本实套通过、判定 20/20，三面 reserved 闸都在管理员直通/配额探针之前，OFF_RESERVED 全关含管理员；本体未改、真数未翻，sellable=0、price=null、charging=false。不自销账，待主席/指挥官验收。
开关账 begin ack 2026-12-27 13:30:25、taken 13:30:26 北京时间，真延迟 21.2 秒，latency_unknown=false，开工行 13:30:28 落账两行齐；交付行未投不冒充。

## 副本实测（仓头 34bad1fc）
- 补丁 `matrix-fix-A-20261227.patch` 3,648B，sha256 `c0022f4c…ccea`。
- 从当前本体复制 batch10/batch11 到 /tmp 干净副本，`patch -p1 --dry-run` 与实套均过；套后 reservedOffGate 命中 batch10=2、batch11=3，与既有工作副本逐字节 cmp 一致（CMP10_OK/CMP11_OK）。
- A 案口径：`RESERVED_OFF_FEATURES={matrix_social}`，canUseVerdict、authorize、matrixTierGate 三面先过 reservedOffGate 再管理员直通/配额探针；宿主未显式传 switchState="on" 永远关，坏 switchState fail-closed；与 entitlement.js reservedOff:true 判定序一致。
- 本体三文件补丁前后 sha256 校验全 OK 未动；本体 reservedOffGate grep 命中 0/0，补丁未套入本体。

## 判定亲跑
- `scripts/matrix_fix_check.mjs` exit 0，selftest 20/20 sellable=0 price=null：管理员/member+grant OFF 拒、开关 on 后管理员与 member+grant 过、无 grant 拒、authorize 写面拒、entitlement 对版、非 reserved 不受影响、坏 switchState 拒、三面闸序在前。
- `scripts/matrix_code.py --selftest` exit 0，10/10 state=OFF_RESERVED sellable=0 charging=false。

## 缺口谁动
1. 裁 A/B 落字（主席倾向 A，指挥官降智期主席身兼两职可裁，恢复后协调）。
2. 裁后唯一操作人套补丁进本体→typecheck/测试→部署三面回读 off 全拒，才销账；TS 本体本次未编译（副本无工程上下文）。
3. 开关真开另走法律审核+James 首收（保留域）；内部两群与矩阵社交分开。

边界：只做副本实测+落件，未改本体、未开开关、未部署、未收费、未推仓、未发信、未碰 D1/凭证、未删件。
