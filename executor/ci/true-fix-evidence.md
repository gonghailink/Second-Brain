# CI typecheck 真修一格 2026-12-25 04:14 CST
- 基线: origin/main 5bbd6b808 隔离 worktree 真跑 tsc --noEmit
- 修前全仓 error TS: 1649 (CI抽验512后又涨; TS2304 928/TS2352 286/TS2322 140/TS7006 102 为主)
- 选件: src/lib/cockpit-participant-timing-core.ts (705行,12错全仓并列最多)
- 根因: 模板融合重复字段——interface 与对象字面量各重复 timing_branchless/length_independent/no_position_leak/not_secret_required (TS2300x8+TS1117x4)
- 修法: 删第二处重复 8 行,语义不变 (同名同值 true/boolean)
- 修后: 该文件 12->0; 全仓 1649->1637 (净减12,无新增)
- 补丁: participant-timing-dedupe.patch (1文件 +1/-8)
- 边界: 只本地 worktree 未推仓; 全仓仍1637错 CI仍红; 同型重复字段病在 participant-leak(12)/token-retry(8) 等多件,可批量同法修; TS2304 928 为最大族需另盘
