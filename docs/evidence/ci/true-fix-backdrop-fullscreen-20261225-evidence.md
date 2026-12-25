# CI backdrop/fullscreen 族真修 2026-12-25
- 基线 origin/main addc4bc15 隔离 worktree + datebomb/team-mode/dashboard/hardcoded-color 四补丁,只本地未推仓
- 复现: backdrop + backdrop-core + fullscreen-nav 3 failed / 30 passed
  1. backdrop mount: 期望 canvas[data-cockpit-holo-frame-bg]{z-index:4!important} 不在 CSS
  2. dark deep-space: 期望 html[data-theme='dark'] #cockpit-control-room[data-fullscreen-nav] 不在 CSS
  3. bottom six: block 切片至 EOF 含 height:
- 根因(三条全是测试旧口径,源已按新裁定走):
  1. z4 是旧注释口径;现行 core/JS/CSS 三处一致 z_index=0 边框底
     (cockpit-holo-frame-bg-core.ts:82、public/js:36 拒非0、main.css:5507 z0),
     backdrop 画布本体 .cockpit-body-backdrop 亦 z0(main.css:5506)。加 z4!important 会压内容违裁定。
  2. 深空底 2026-12-24 anti-wash 裁定无条件不挂主题(holo-deep-guard 明禁 theme-gated);
     实测加主题规则即红 deep-guard 1 条,已撤。backdrop 测试主题期望与裁定正撞。
  3. bottom-six 块本身 paint-only 无 height:/bottom:;切片无界把后续
     nebula .cockpit-nebula-webgl{height:100%} 误纳入。
- 修法(2 测试文件,断言不弱化、改对真规则):
  1. backdrop:145 改断言 backdrop+holo-frame 两画布真 z0 规则
  2. backdrop dark 改断言无条件深空选择器 + 明禁主题门(与 deep-guard 同口径)
  3. fullscreen:163 切片定界至下一块 Expanded column,paint-only 断言原样
- 验证:
  - 四补丁叠加 worktree: backdrop/backdrop-core/fullscreen/holo-frame-bg/holo-deep-guard 5 文件 43/43 passed(本族 3 清零)
  - 干净 origin/main 独立 worktree apply --check 过,apply 后 backdrop/fullscreen/deep-guard 27/27 passed
  - 补丁 backdrop-fullscreen.patch 2,366B,与前四补丁无重叠可独立 apply,主席亲推
- 诚实边界: 其余族(en-labels/hashtags 性能/eval privacy 等)未在本格;CI 全绿未成
