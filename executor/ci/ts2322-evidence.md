# CI TS2322 族真修证据 (2026-12-25)

## 口径
- 基线: origin/main `4e84de2b7` 隔离 worktree, 真口径 `npm run typecheck` (wrangler types && tsc --noEmit)
- 修前全仓 **512 错**: TS2352 286 / TS2322 102 / TS2353 33 / TS2339 32 / TS2300 32 / TS1117 16 / TS2304 8 / TS18046 2 / TS2307 1
- 注: 「剩余 226」是 TS2352 补丁假想叠加后口径 (512-286); 本补丁独立于 TS2352 补丁, 两补丁叠加预计 410-286=124 (未实测叠加)

## 根因
TS2322 102 处全是同一病: `Type '{} | null' is not assignable to type 'number'`,
分布 54 个 `src/lib/cockpit-*-core.ts`, 全在 plan 函数末尾
`claim.columns = opts.columns` / `claim.min_cohort_size = opts.minCohortSize` 型赋值 (54 处带 undefined 守卫 + 48 处块内赋值)。

真根因不在赋值处: plan 函数首行
`if (!isPlainObject(opts)) throw new Error("plan-opts-not-plain-object");`
的 `v is Record<string, unknown>` 类型守卫把已声明为 `Plan*Opts` 接口的
opts 窄化成交集, 属性访问类型被污染成 `'{} | null'`, 接口里明写的
`columns?: number` 失效。赋值前已有 isIntIn 范围校验 + defects 抛错, 运行时值必为合法 number。

## 修法 (根修, 非逐处 cast)
54 文件同型一行: `isPlainObject(opts)` → `isPlainObject(opts as unknown)`,
阻断守卫窄化污染 opts 变量本身; 运行时传参/判定/抛错语义零变化。
54 files changed, 54 insertions(+), 54 deletions(-)。

## 修后真跑对比
- 全仓 **512 → 410 (净减 102)**, TS2322 **102 → 0**
- 错误集 diff: removed=102, new_errors=0 (只有删除, 无新增)
- 剩余: TS2352 286 / TS2353 33 / TS2339 32 / TS2300 32 / TS1117 16 / TS2304 8 / TS18046 2 / TS2307 1
- vitest 抽验 3 个受影响文件 (upgrade-subscription / two-factor / withdraw-consent): 33/33 pass

## 诚实边界
只本地 worktree 未推仓 (worktree 已清理); 全仓仍 410 错 CI 仍红。
补丁: ts2322-plain-object-guard.patch (54 文件, 38,415B, 主席亲推, git apply 即可)。
