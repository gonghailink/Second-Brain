# 矩阵真活（S1 · liudi-matrix-real-s1-1227）

判定：矩阵社交开关三面两判仍在、未统一。entitlement 纯逻辑面 OFF_RESERVED 全关含管理员，后端 can_use / authorize+matrixTierGate 两面管理员直通无 reserved 检查。A案补丁本地亲跑 20/20，未套本体、未部署，sellable=0、charging=false，真数未翻。不自销账，待指挥官裁 A/B。
接单 ack 2026-12-27 13:00:47、taken 13:00:48 北京时间，真延迟 19.53 秒，latency_unknown=false，开工行 13:00:49。

## 三面真数（sb434 仓头 433a706c CMD465，只读亲核）
| 面 | 位置 | 现判 |
|---|---|---|
| ① entitlement 纯逻辑 | `src/lib/entitlement.js:46` matrix_social `reservedOff:true`；:175/:232 `reservedOff && switchState!=='on'` 回 off_reserved | 全关含管理员、grant 休眠；与头注释「唯一例外 matrix_social 开关面优先于管理员直通」一致 |
| ② 后端 can_use | `src/lib/cockpit-ui-backends-batch10.ts:323` canUseVerdict，:332/:611 admin `allowed:true/admin_superset_no_membership_gate` | 管理员直通，reserved 检查 0，与①冲突 |
| ③ authorize+写面 | `src/lib/cockpit-ui-backends-batch11.ts:279` authorize，:286 admin `admin_superset`；:161 matrixTierGate 配额探针放行建群/加成员/发帖 | 管理员直通，reserved 检查 0，与①冲突；只补②不够 |
- 本体 `reservedOffGate` grep 三文件均 0，A案补丁未套入，三面两判原样。
- Jarvis 面：app.js:10 `matrixSocial:{enabled:false,locked:true}` 灰锁，reserved 命中 app.js 10/index.html 2，本地锁面与①同向，未部署。
- 生产真判未亲核，不称已全关或已开放。

## A案补丁亲跑
- 补丁 `wiki/matrix-fix-A-20261227.patch` 3,648B sha256 `c0022f4c…ccea`；判定脚本 `scripts/matrix_fix_check.mjs` 6,882B sha256 `42e7524a…9b4c`，与登记对版。
- 亲跑 exit 0：**selftest 20/20 sellable=0 price=null**——三面 reserved 闸在管理员直通/配额探针前，OFF 全拒含管理员，on 后管理员/member+grant 过，坏 switchState fail-closed，RESERVED 清单 [matrix_social] 一致。
- `matrix_code.py --selftest` 10/10 state=OFF_RESERVED。
- CMD465 为语义重封判分 23/32 不过，无矩阵 A/B 裁定，裁定仍待指挥官落字。

## 缺口谁动
1. 指挥官裁 A（开关面优先全关含管理员，倾向 A）或 B（管理员豁免，须改 entitlement 注释与判定序）落字。
2. 裁后唯一操作人套补丁→typecheck+原口径测试→部署后管理员三面回读 off 全拒，才销账。
3. 开关真开另走法律审核+James 首收裁；内部两群与矩阵社交不混账。

边界：只读亲核+落件，未改本体、未套补丁、未开开关、未建群、未部署、未推仓、未发信、未碰 D1/凭证、未删件；sellable=0，embedding 仍 DEGRADED。
