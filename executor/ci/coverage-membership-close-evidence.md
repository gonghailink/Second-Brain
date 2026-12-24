# CI coverage 第一族 bad_membership_close_response 真修 2026-12-25
- 基线 origin/main 1646aecfd 隔离 worktree ~/workspace/tmp/ci-cov-wt
- 复现: membership-close.test.ts 3 failed (close_pass false / bad_membership_close_response)
- 下钻链: membership_close checks 唯一失败 membership_ops_wired -> ops checks 唯一失败 mothership_close_pass -> mother checks 唯一失败 cockpit_close_pass -> cockpit evaluate({}) close_pass=true, plan 用真 today 失败
- 根因: 日期炸弹。progress record_date=2026-12-23, PROGRESS_RECORD_FRESH_GRACE_DAYS=1, 真 today 2026-12-25 age=2 stale; evaluateMembershipClose 传 input.today 给 progress 面, 但 ops->mother 链不传 today, planMothershipClose 用真日期, 判定日与真日期不一致
- 修法: planMembershipCockpitCloseCheck(backends, today?) 线程传 planMothershipClose(backends, today); evaluateMembershipClose 传 input.today。2 文件 3+/3-
- 验证: membership-close.test.ts + cockpit-acceptance-faces-zh-error.test.ts 全过 (同跑 membership-cockpit-close-check.test.ts 3 failed, 该面 plan 无日期用真 today, record 本身已 stale, 属 bad_membership_cockpit_close_check_response 族)
- 诚实边界: 第一族判定日一致性已修; record_date 2026-12-23 本身过期未改 (4 处 record_date + 8 处测试断言), 其余 93 失败族同根日期炸弹, 须主席定 record 更新日更或全链 today 线程。未推仓。
