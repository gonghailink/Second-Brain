# CI TS2304 族根因盘点+真修一格 2026-12-25 04:22 CST
- 基线: origin/main 7aa66b658 隔离 worktree 真跑
- 裸跑 tsc --noEmit: 1649 错, TS2304 928 (ExecutionContext 400/D1Database 199/Ai 123/KVNamespace 74/D1PreparedStatement 66/VectorizeIndex 26 等 Cloudflare Workers 全局类型)
- 根因: tsconfig include worker-configuration.d.ts (wrangler types 生成, gitignore 第88行), types 仅 ["node"]; 裸 tsc 缺生成文件即 928 假红。CI 真路径 npm run typecheck = wrangler types && tsc --noEmit
- 按 CI 真路径复跑: wrangler types 成功 (551446B) 后 tsc 512 错, 与 CI 抽验 512 对版; TS2304 只剩 8
- 真 TS2304: src/lib/cockpit-token-retry-core.ts 8 处 throw new Retry(...) — 模板改名把 Error 误改成 Retry; 同族 token-alphabet/attempt/backoff 全用 throw new Error
- 真修: 8 处 Retry->Error, 语义与同族一致
- 修后真跑: 全仓 512->504 (净减8), TS2304 8->0, 错误集 diff 只有删除、无新增
- 补丁: token-retry-error.patch (1文件 8+/8-, 2710B) 主席亲推
- 边界: 只本地 worktree 未推仓 (worktree 已清理); 全仓仍504错 CI仍红 (TS2352 286/TS2322 102/TS2353 33/TS2339 32/TS2300+1117 48 待修); 前两批裸 tsc 口径 1649/1601 含 928 假红, 真口径应以 wrangler types 后 512 为准
