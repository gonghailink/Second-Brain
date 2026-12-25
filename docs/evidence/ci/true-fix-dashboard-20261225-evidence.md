# CI 剩余族 dashboard 真修证据（2026-12-25）
基线 origin/main addc4bc152 + datebomb + team-mode 两补丁，隔离 worktree /tmp/ci-dash-wt，只本地未推仓。
## 复现
test/ui/dashboard-modules + due-deep-link-boot：2 failed / 13 passed。
失败全同因：页面已加载 mobile-topedge-plus.js（nav.js 后），docs/dashboard-architecture.md
加载序与 layers 表均漏登记该脚本。
## 修法（1 文件 2 处）
- Shell 层表 nav.js 后补 js/mobile-topedge-plus.js
- 加载序链 nav.js → mobile-topedge-plus.js → refresh.js
## 验证
同 2 文件复跑 15/15 passed。本族 2 清零；其余族（硬编码色/hashtags 性能/eval privacy）未在本格，CI 全绿未成。
补丁 dashboard.patch 独立 apply 于 origin（与 datebomb/team-mode 无重叠），主席亲推。
