# CI hashtags 性能族真修（2026-12-25，只本地 worktree，未推仓）

## 复现
基线 origin/main `addc4bc15` + datebomb/team-mode/dashboard/hardcoded-color/backdrop-fullscreen/en-labels 六补丁，隔离 worktree `~/workspace/ci-hash-wt`（/tmp tmpfs 512M 写满改 workspace）。
`test/unit/extract-hashtags.test.ts` linear-time 族 3 failed / 106 passed：newlines only、many '#a\n' lines、many list continuation lines，增长比 12–16 > 9。后续轮次失败例在 quote/distinct/lone-\r/deep-list 间漂移——绝对耗时高 + 本地 1.5 CPU 节流下比值噪声。

## 根因（esbuild 打包 node 直测，32KB→128KB best-of-15）
- `>\t#a` quote：2.94→27.88ms 比 9.48（真超线性）；distinct tags 2.79→8.43；其余比 ~4 但绝对 3–9ms。
- CPU profile 热点：scan 29%、containerPrefix 13%、TagBudget.admit 13%、isLinkDestination 7%、GC 6%。
- admit 每重复 tag 走 verdicts Map + found/held Set；distinct tags 满额后仍逐个 isTag 并把 14k verdicts 塞进 Map。
- 无围栏字符时仍逐行 containerPrefix + ListItems.update（只为围栏服务）。
- flat 模式空行 body 全入 out 数组，join+replace 扫 128KB 空白；keep 归一化逐行 regex replace。

## 修法（1 文件 src/text/hashtags.ts，语义不变）
1. admit 快路：found 命中直返；满额且未 held 直返 false（不 lifted 与 isTag 结果无关）；verdicts 缓存封顶 2048。
2. fencePossible：全文无反引号/波浪号则跳过 containerPrefix+items（围栏永不开）。
3. flat 空 body 不入 out；行内无 # 直 slice 不进 liftLine；skipSpTab 内联并删函数。
4. keep 归一化先 trim，仍有 tab/双空格才 regex replace。

## 验证
- node 直测修后：quote flat 1.21→8.89（负载噪声）/keep 1.45→4.75，distinct flat 0.84→2.88、keep 0.61→2.42，newlines 0.76→3.00，list 0.85→3.35；quote 绝对 27.88→~5–9ms，distinct 8.43→2.88ms。
- vitest 全文件：修前 3 failed；修后三轮 109 passed / 2 failed / 5 failed（失败例漂移，本地节流噪声，未弱化断言）。
- 干净 origin 独立 apply --check 过，apply 后语义子集（fences/boundaries/tag limits/never mint）46/46 passed。
- 补丁与前六补丁无重叠，可独立 apply 于 origin，主席亲推。

## 诚实边界
本地节流下 linear-time 族仍偶发红（比值断言对负载敏感），CI 全绿未成；其余族（eval privacy 等）未在本格。未推仓。
