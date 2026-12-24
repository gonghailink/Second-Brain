# CI coverage 日期炸弹全链真修 2026-12-25
- 基线 origin/main bfa4ce745 隔离 worktree ~/workspace/tmp/ci-cov2-wt,只本地未推仓
- 根因: progress record_date=2026-12-23 + grace 1 天,真 today 2026-12-25 age=2 stale;
  plan* 默认真日期 vs evaluate* 默认 record_date,判定日不一致;且 3 处链内 plan 调用未传 today
- 修法三件:
  1. today 线程全链 5 文件: membership-close / membership-cockpit-close-check(前格补丁)
     + all-development-acceptance:542 / cockpit-close-grand-acceptance:126 /
     mothership-total-acceptance:332 三处 planMembershipCockpitCloseCheck 补传 today
  2. record_date 日更 2026-12-23→2026-12-25: src 4 记录核 + all-development 3 处硬比对
     + public/js 7 校验面,共 14 处
  3. test today 钉同步平移 +2 天(71 文件 186 处 today:/plan 钉 + deploy-total 无空格钉 2 处),
     age 语义不变(fresh age0 / stale age3 / 记录前 throw);record_date 断言 8 处同步
- 改动: 91 文件 +206/-206,补丁 datebomb-full-chain.patch 148,276B
- 真跑:
  - 全链 19 文件: 45 failed → 2 failed(deploy-total 钉法漏)→ 补后并入下行
  - 平移面 75 文件: 75 passed / 159 tests passed
  - 全量 vitest run(非 coverage): Test Files 381 failed | 1763 passed | 30 skipped (2174);
    Tests 39 failed | 17356 passed | 99 skipped | 1 todo (17495),Duration 2330s
  - 对 CI 基线(427 文件 / 93 测试 failed): 测试失败 93→39,bad_*_response 族清零(日志 grep 0)
- 剩余 39 非日期因: ui team-mode/dashboard-modules/due-deep-link、cockpit 硬编码色/en-labels、
  extract-hashtags 性能阈值(本地 CPU)、eval privacy/cli、entry-write-inventory;
  367 failed suites 为 test/*-check.test.js 缺 ./x_check.js 模块既有债(CI 同在)
- 诚实边界: record_date 日更治标——grace 1 天,12-27 再 stale,须日更例程或 RECORD_DATE
  单源+测试派生钉(主席定);coverage 模式未本地跑(全量普通模式代验);typecheck 未跑
  (改动为日期字面量+today 线程,入仓前主席亲验);未推仓,CI 全绿未成
