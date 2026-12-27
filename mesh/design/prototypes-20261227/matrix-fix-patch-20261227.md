# 矩阵开关统一补丁 · A案本地副本（S3 · liudi-matrix-fix-patch-s3-1227）

判定：A案补丁在本地副本建成并亲跑判定 20/20——三面（can_use / authorize / matrixTierGate 写面）reserved 检查都在管理员直通之前，OFF_RESERVED 全关含管理员，与 entitlement.js 纯逻辑逐格对版。未改仓内本体、未推仓、未部署，sellable=0、price=null、charging=false。裁定待指挥官，不自销账。
接单 ack 2026-12-27 07:42:01、taken 07:42:02 北京时间，真延迟 35.91 秒，latency_unknown=false，开工行 07:42:03。只收尾不弹新卡。照 `matrix-fix-20261227.md` 施工单做 A案，B案只写差异不施工。

## 亲核定位（sb434 仓头 0d530b94，fetch 后 HEAD=origin/main，脏 0）
- `src/lib/entitlement.js:46` matrix_social `reservedOff:true`；判定序开关面优先（:175），`switchState!=='on'` 回 `off_reserved`，管理员与已有 grant 都不放行。头注释明文「唯一例外 matrix_social：开关面优先于管理员直通，OFF_RESERVED 全关含管理员」。
- `src/lib/cockpit-ui-backends-batch10.ts:323` canUseVerdict：admin 直接 `allowed:true/admin_superset_no_membership_gate`，无 reserved 检查；membershipCanUseMany 经此判定，matrix_group_chat 读它。
- `src/lib/cockpit-ui-backends-batch11.ts:285` authorize：admin 直接 `allowed:true/admin_superset`，无 reserved 检查；`matrixTierGate`（:161）经 membershipCanUseMany + decideMatrixGroupCreate 给 admin advanced 配额，建群/加成员/发帖写面随之放行——只补 can_use 一面不够，写面须同闸。

## A案补丁（本地副本，仓内本体未动）
- 工作副本 `wiki/matrix-patch-work/`：batch10 216,908B sha `f180f79d…a4`、batch11 21,965B sha `7e2f30d0…ac`（补丁后）；entitlement.js 13,299B 与 tier_charts.js 4,623B 为未改原件副本，cmp 与仓内一致。
- batch10：新增 `RESERVED_OFF_FEATURES={"matrix_social"}` + 导出 `reservedOffGate(feature, switchState)`；canUseVerdict 首行先过闸（`allowed:false/reason:off_reserved/price:null`），再管理员超集。switchState 可选参，宿主未显式传 `'on'` 永远关，现有调用方零改动即 fail-closed；开关真开时宿主显式传 `'on'`，另走法律审核+首收裁。
- batch11：import reservedOffGate；authorize 对 `matrix-social` 先闸后管理员直通；matrixTierGate 入口先闸，OFF_RESERVED 时 refusal `off_reserved`，写面全拒；头注释同步 A案口径。
- diff `wiki/matrix-fix-A-20261227.patch` 3,648B sha `c0022f4c…ea`：在干净副本 `patch -p1 --dry-run` + 实套均过，套后两文件与工作副本 cmp 一致（PATCH_APPLY_CMP_OK）。仓内 `git status` 脏 0，本体未改。

## 判定脚本亲跑（wiki/scripts/matrix_fix_check.mjs 6,882B sha `42e7524a…9b4c`）
- `node --check` 过，亲跑 exit 0，**selftest 20/20 sellable=0 price=null**：管理员+reservedOff canUseVerdict 拒、member+grant 拒（grant 休眠）、开关 on 后管理员过、on 后 member+grant 过/无 grant 拒、price=null 全判定不变、authorize 管理员 matrix-social 拒/其它栏过/member 拒、matrixTierGate 写面拒、entitlement 纯逻辑 admin off 拒/on 过/member+grant off 拒、RESERVED 清单与 entitlement 一致、非 reserved 与 basic 不受影响、坏 switchState fail-closed、补丁文本三面闸序都在管理员直通/配额探针之前。
- 脚本镜像补丁后三面判定序并真引 entitlement.js 原件对版；TS 本体未编译（本地副本无工程上下文），施工时须仓内 typecheck+原口径测试全绿+生产回读才销账。

## B案差异（只写不施工）
- B案管理员豁免：后端两面维持 admin 直通，须明文改 entitlement.js 头注释与判定序（reserved 检查移到 isAdmin 之后）、matrix_social 对管理员开放而对 member 仍关；与现行注释「全关含管理员」相冲突，且内部两群与矩阵社交易混账。主席倾向 A（与现行定版注释一致），裁定落字待指挥官；裁 B 则本补丁作废、另出 B案补丁，不许只改后端不改注释。

## 边界与下一步
- 只做本地副本补丁+判定脚本，未改仓内本体、未开开关、未建群、未接总线、未部署、未发信、未推仓、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
- 下一步：指挥官裁 A/B 落字 → 唯一操作人套补丁进仓 → typecheck/测试原口径全绿 → 部署后管理员实测三面回读（off 全拒 off_reserved）→ 验收销账。开关真开另走法律+首收。
- 旁证 triad all PASS；REFERENCE 24,659B 子弹头 grep 1（08:00 窗再核）。
- 开关账开工 2026-12-27 07:42:03 北京时间 + 交付行（hot_auto 双 expect）；不自销账，待指挥官验收。
