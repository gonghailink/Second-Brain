# CI TS2353+TS2339 两族真修证据（2026-12-25）

隔离 worktree，origin/main `a7d8e92a1`，先叠四补丁合并补丁（stack-4patches-combined.patch，git apply 干净），真口径 `npm run typecheck`（wrangler types && tsc --noEmit），只本地未推仓。

## 根因（两族同病）
16 个 cockpit-*-core.ts 的 plan 函数 opts 内联类型漏声明 `*AgeDays?: number` 字段，但函数体已读 `opts.*AgeDays`（TS2339×32）、测试已传该字段（TS2353×32）。limits 常量与 allowed-keys 白名单里都有 age_days，唯独 opts 类型漏了。另 transfer-entry claim 字面量有 `withdrawable` 而接口漏声明（TS2353×1），且接口多余 `transferable` 字段（校验白名单无此键、字面量无此字段）。

## 修法（根修）
- 16 文件 opts 类型各补 `<field>AgeDays?: number;`（紧随 snapshotRetentionDays）。
- transfer-entry 接口补 `withdrawable: boolean;`、删多余 `transferable: boolean;`（曾试字面量加 transferable:false，校验器 unknown-key 拒、3 测试红，还原对比实锤后改删接口字段）。

## 真数
- 叠四补丁后：**68 错**（TS2353 33 / TS2339 32 / TS18046 2 / TS2307 1），与前格对版。
- 本修后：**3 错**（TS18046 2 / TS2307 1），TS2353 33→0、TS2339 32→0，净减 65，新增 0。
- vitest 抽验 cleanup/transfer-entry/snapshot-point/download-key 四文件 **50/50 pass**。

## 实物
- `ts2353-ts2339-age-days.patch`（17 文件，13,273B；纯本修 17 文件，叠在四补丁之上 apply）

## 诚实边界
只本地 worktree 未推仓（已清理）；全仓仍 3 错 CI 仍红：TS18046×2（inapp-channel/inbox-entry rec unknown）、TS2307×1（recipient-idempotency 测试引不存在模块）待修。cancel-in-progress 推仓节律未处理。
