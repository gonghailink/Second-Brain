# CI TS2352 族批量真修证据 2026-12-25

- 基线: origin/main b15e1dd81 隔离 worktree,真口径 `npm run typecheck`(wrangler types && tsc --noEmit)
- 修前: 全仓 512 错,TS2352 286(最大族),TS2322 102,TS2353 33,TS2339 32,TS2300 32,TS1117 16,TS2304 8,TS18046 2,TS2307 1
- 根因: 286 处全在 test/unit/cockpit-*-core.test.ts(101 文件),模板测试把 Claim/SectionEntry 接口对象 `as Record<string, unknown>`(含 Record<symbol/PropertyKey, unknown> 8 处)强转,接口无索引签名不重叠,TS2352 拒转。测试本意是造坏对象验拒绝闸,强转是故意的。
- 修法: 按 tsc 报错行逐行精准改 `as Record<` → `as unknown as Record<`(tsc 建议的正路),286 行 101 文件,运行时语义零变化(类型断言编译期擦除)。未动 src/,未动能编译的同型强转。
- 修后真跑: 全仓 512→226(净减 286),TS2352 286→0,错误集 diff 只有删除、无新增错。
- 运行时抽验: vitest 3 个受影响测试文件 33/33 pass。
- 实物: ts2352-unknown-cast.patch(101 文件,286+/286-,135,616B,主席亲推)
- 诚实边界: 只本地 worktree 未推仓(worktree 已清理);全仓仍 226 错 CI 仍红,剩余 TS2322 102、TS2353 33、TS2339 32、重复字段 48(TS2300+TS1117)、TS2304 8 待修。补丁大(135KB),推仓建议走 git apply 或分片。
