# batch599 CI coverage 红诊断

判定：**根因定案——不是覆盖率阈值、不是计时红，是 privacy guard 复发：19 个新文件又被强塞进 gitignored 的 docs/。修法明确，待六弟施工带绿运行号。**

## 一手证据（2026-12-20 19:42–19:44 CST 实查）

- 最新已完成失败 run：`gonghailink/Second-Brain` CI **#271**（50619825139，head 93ea8afb）。六 job 五绿一红，红在 test job 的 `npm run test:coverage` 步，test job 11:34:53Z→11:38:40Z（3m47s）。
- 失败日志尾：`Failed Tests 1`，唯一失败 `test/eval/privacy.test.ts > guard 1: ignore rules > no tracked file is also ignored`，`expected […(19)] to deeply equal []`。**Test Files 1 failed | 692 passed | 30 skipped；Tests 1 failed | 9593 passed | 103 skipped | 1 todo**，Duration 201.23s。
- 本地复现：`npx vitest run test/eval/privacy.test.ts -t "no tracked file is also ignored"` 同样 19 件逐字一致（1.33s）。诊断器 `diagnose.py` 独立复算：tracked docs 20 = 允许 1（docs/dashboard-architecture.md，.gitignore 显式否定）+ tracked-but-ignored **19**，见 `result.json`。单测 3/3。
- vitest.config.ts coverage 段**无 thresholds**——覆盖率本身不可能红，「coverage 红」只是步名误称。
- 计时红已治：#271 全套仅此 1 失败，CMD040 的 11 个 coverage 计时红在六弟 945e5c23 修复后未复发。51 件 docs 冲突的旧账也已清——这是**新塞的 19 件**（data-proxy v12/v13/distributor、cmd072 意见、采集登记、slim 清单、liudi-evidence-20261220-1400/ 六件等，六弟席 12-20 白天陆续 force-add），team-docs/README 立的规矩没拦住后续落点。

## 修法（给六弟，一次到位）

1. 19 件 `git mv` 到 `team-docs/` 下（建议 `team-docs/liudi-20261220/`，liudi-evidence 子目录整体平移）。已核引用面：.mjs 间全是同目录相对 import（v13→v12 core、verify→core），整组平移不断链；mesh 历史信里指向旧 docs/ 路径的是历史记录，不改写，今后信件用新路径。勿削弱 guard、勿改 .gitignore docs/*。
2. 推后带绿运行号验收：test job 全绿才销账。注意在制 run #272/#273 及之后每推一轮必红（同 19 件），修完一推即验。
3. 防复发（结构约束，指挥官裁）：六弟落证据文件默认 team-docs/，docs/ 只许 dashboard-architecture.md；可在其推仓前加一道 `git ls-files docs/` 自检（>1 即拦）。

## 附带浪费面（指挥官裁，不在本单施工）

- paths-ignore 只免 mesh/**，证据增量推 team-docs/** 每推触发全套 CI（test job ~3m47s + 五 job 并行），今日已烧 35+ 轮全红。两选一或叠加：① ci.yml paths-ignore 加 `team-docs/**`（但 privacy guard 扫 tracked 文件，team-docs 推正是它该看的——若免跑，docs/ 误塞要等下次代码推才暴露，权衡）；② concurrency cancel-in-progress（新推取消旧跑，零盲区）。改 workflow 须走出远门凭证。
- 本线未改仓、未推、未动 workflow。凭证扫描：本包无凭证串。
