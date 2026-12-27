# 矩阵开关核查（S3 · liudi-matrix-s3-1227）

判定：矩阵社交开关三面两判仍在、未统一，真数未翻。entitlement 面 OFF_RESERVED 全关含管理员；后端 can_use 与 authorize 两面管理员直通无 reserved 检查。A案补丁本地亲跑 20/20 未套本体，sellable=0、charging=false。不自销账，待主席/指挥官验收。
开关账 begin ack 2026-12-27 13:28:33、taken 13:28:36 北京时间，真延迟 26.68 秒，latency_unknown=false，开工行 13:28:38 落账两行齐；交付行未投不冒充。

## 三面真数（sb434 仓头 ca56764f，只读亲核）
| 面 | 位置 | 现判 |
|---|---|---|
| ① entitlement 纯逻辑 | `src/lib/entitlement.js:46` matrix_social `reservedOff:true`；:175/:232 `reservedOff && switchState!=='on'` 回 off_reserved | 全关含管理员，开关面优先 |
| ② 后端 can_use | `src/lib/cockpit-ui-backends-batch10.ts` canUseVerdict，admin 回 `allowed:true/admin_superset_no_membership_gate` | 管理员直通，reserved 检查 0，与①冲突 |
| ③ authorize+写面 | `src/lib/cockpit-ui-backends-batch11.ts` authorize admin 回 `admin_superset`；matrixTierGate 配额探针 | 管理员直通，reserved 检查 0，与①冲突 |
- 本体 `reservedOffGate` 三文件 grep 命中 0，A案补丁未套入。
- Jarvis 面 app.js:13 `matrixSocial:{enabled:false,locked:true}` 灰锁，与①同向，未部署。
- 内部日常群/开发群与矩阵社交分开，内部不设权限不等于矩阵对外部用户开放。
- 生产真判未亲核，不称已全关或已开放。

## 补丁亲跑
- `scripts/matrix_fix_check.mjs` exit 0：selftest 20/20 sellable=0 price=null，三面 reserved 闸在管理员直通/配额探针前，OFF 全拒含管理员，坏 switchState fail-closed。
- `scripts/matrix_code.py --selftest` 10/10 state=OFF_RESERVED sellable=0 charging=false。

## 缺口谁动
1. 裁 A（开关面优先全关含管理员，倾向 A）或 B（管理员豁免改判定序）落字；指挥官降智期主席身兼两职可裁，恢复后协调。
2. 裁后唯一操作人套补丁→测试→部署后管理员三面回读 off 全拒，才销账。
3. 开关真开另走法律审核+James 首收裁（保留域）。

边界：只读亲核+落件，未改本体、未套补丁、未开开关、未部署、未推仓、未发信、未碰 D1/凭证、未删件。
