# CI 剩余39第一族 ui team-mode 真修证据（2026-12-25）

基线 origin/main addc4bc152 + datebomb-full-chain.patch，隔离 worktree /tmp/ci-team-wt。

## 复现
6 文件（team-mode-reveal/agreement/panel/activity + team-mode-floor/flag）：143 测试 12 failed + 12 unhandled errors。
失败全同因：`TypeError: document.addEventListener(...) is not a function`（agreement 11 + reveal 1）；
unhandled：`doc.createElementNS is not a function`（cockpit-reference-align sbIcon）。

## 根因
1. `public/js/nav.js` 尾两个 `document.addEventListener(...)` 无分号；测试按 index.html 顺序拼接全部脚本，
   下一脚本 mobile-topedge-plus.js 的 IIFE `(function(global){...})(...)` 被解析为对 addEventListener
   返回值的调用。浏览器分脚本加载不触发，拼接/打包即炸——真隐患。
2. `sbIcon` 无守卫直调 `doc.createElementNS`，假 DOM/旧环境抛错成 unhandled rejection。

## 修法（2 文件，team-mode.patch 2025B）
- nav.js 两处 `})` → `});`
- sbIcon 加 createElementNS 存在性守卫，回退 createElement（同 ledger.js/board.js 既有先例）。

## 验证
同 6 文件复跑：143/143 passed，0 failed（vitest json 报告实数）。
未推仓，主席亲推；补丁叠 datebomb 之上 apply（与 datebomb 改动文件无重叠，可独立 apply 于 origin）。
剩余 39 中本族 12 清零，其余族（dashboard/硬编码色/hashtags 性能/eval privacy）未在本格。
