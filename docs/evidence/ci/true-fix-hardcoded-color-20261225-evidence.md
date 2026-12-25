# CI 硬编码色族真修 2026-12-25
- 基线 origin/main addc4bc15 隔离 worktree ~/workspace/tmp/ci-color-wt
  + datebomb/team-mode/dashboard 三补丁,只本地未推仓
- 复现: cockpit-dark-mode + cockpit-recurrence-guard 3 failed / 7 passed
  - cockpit CSS 硬编码色 1 处: main.css:5648 nav-tab color:#a5f3fc
  - cockpit JS 硬编码 hex 2 处: cockpit-nebula-webgl.js colorA #1d4ed8 / colorB #22d3ee
    (recurrence-guard audit 同因 named hardcoded_color:cockpit-nebula-webgl.js:#1d4ed8)
- 根因: nebula 器官与全屏导航面绕过 --holo-* 变量表直写色值;
  #22d3ee=--holo-cyan、#a5f3fc=--holo-cyan-pale 已有变量,#1d4ed8 无变量
- 修法(2 文件):
  1. main.css :root 全息调色板补 --holo-blue:#1d4ed8;
     nav-tab 改 color:var(--holo-cyan-pale,#a5f3fc)
  2. cockpit-nebula-webgl.js 照同族先例加 holoVar() 定义,
     NEBULA_CONFIG 改 nebulaConfig() 挂载时读
     colorA=holoVar(--holo-blue)||blue、colorB=holoVar(--holo-cyan)||cyan,
     其余参数/opacity_cap 不变,色值与原硬编码逐一等值
- 验证:
  - dark-mode + recurrence-guard + holo-deep-guard: 3 文件 13/13 passed(本族 3 清零)
  - 邻居 css-parses/tokens-living-thread 17/17、glass-panel/hologram-starmap/
    nebula-fallback/theme-skin 24/24 passed;nebula JS 语法 check 过
  - 补丁 hardcoded-color.patch 2,197B,干净 origin/main worktree apply --check 过,
    与 datebomb/team-mode/dashboard 无重叠,可独立 apply,主席亲推
- 诚实边界: 其余族(backdrop/fullscreen-nav/en-labels/hashtags 性能/eval privacy 等)
  未在本格,邻居全跑时 backdrop/fullscreen 仍有既有红;CI 全绿未成
