# gw cron-router 影子标志 stage（S5 真活·2026-12-29）

判定：**待补——影子标志本地核已施工亲测 8/8，未接 router、未部署、未推仓、未 seed、未影子跑。** 停影子版链刷版转真活。本地攒批交指挥官统一推；推仓与 CF 更新归指挥官，CF 窗口 12:00–20:00。不自销账。

## 亲读现行代码

本地 gw 树 `packages/proxy/src/runtime/cron-router.ts`：只查 `cron_jobs WHERE enabled=1`，到点经 `last_fired_minute` 抢占防重复，HTTP 扇出 target_url，结果写 `cron_run_logs` 并回写 `last_status`，单 tick 上限 20，存量行 fail-closed 校验（方法/URL/headers/body 上限）齐备。缺口：router 不认 body `shadow:true`——甲形 `enabled=1`+shadow 若照现行扇出，入口不 honor 即首抓/写生产仓；`enabled=0` 又不点火攒不到拍。

## stage 两件（`push-stage-s5-cron-shadow-flag/src/lib/`，同批推勿单推测试）

- `gw-cron-shadow-flag-core.ts` 4,801B `981d46f2…`：纯核零 IO，fetch 注入。
  - `parseShadowFlag`：body 对象 `shadow===true`→shadow，`===false`→live（切主只翻标记），无键/存量非 JSON→none（行为不变）；非布尔、含 "shadow" 字面却解析不成对象→invalid fail-closed。
  - `planCronDispatch`：shadow/invalid 恒 `fetchAllowed=false`+`productionWriteAllowed=false`，last_status 具名 `shadow-ok`/`fail: invalid shadow flag`。
  - `dispatchCronJobShadowAware`：影子拍绝不调用 fetch——不首抓、不写生产仓（目标仓零触碰）；日志 ok=1、shadow=1、error 具名抑制原因，router 照旧抢占 `last_fired_minute`+写自身 `cron_run_logs` 攒三拍证据（自身日志非生产仓）。live/none 恰 fetch 一次，失败/抛错照旧记 fail。
- 测试 3,770B `c1fbfd32…`，node --test 亲跑 **8/8 绿**：恰真/恰假/无键、非布尔与坏 JSON fail-closed、影子计划双禁、影子零 fetch、三影子拍连跑零 fetch、invalid 零 fetch、live 恰一次、live 失败不冒充影子。

## 接线口径（呈指挥官，未自改生产）

router `dispatchJob` 前先 `planCronDispatch`：shadow/invalid 走本核短路日志，live/none 走现行 `storedCronDispatch`+fetch；`last_status` 影子拍写 `shadow-ok` 与真 ok 区分，`cron_run_logs` 无 shadow 列时靠 error 具名+last_status 对账（加列另裁）。纠正序承描述符 stage：只读核生产→seed enabled=0 回读→裁甲/乙（本核为乙形 router 标志实现，甲形入口 honor 亦可叠加）→enabled=1+shadow:true 连三拍→只翻 shadow:false 切主→回滚 enabled=0。

卡点：指挥官裁甲/乙+target 入口具名+接线/加列口径，推 stage 后白天窗口施工回读；首抓/注册/付费另闸，凭证值不进文件。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未部署、未 seed、未手动 dispatch。待主席验收，不自销账。
