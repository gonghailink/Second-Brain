# S6 真功能证据：驾驶舱 T0 自动跑方案（2026-12-22，停刷模板，待指挥官验收，不自销账）

## 缺口
T0 冒烟此前只在人工跑 `cockpit-regression-t0t1-runner.mjs` 时顺带跑（整跑约 30 秒含 T1），
六线并行追加后没人保证每追加必过 T0；已知事故：并行追加致星图索引 stale、
post-repair 回归 17/4 红靠人工发现。待裁项「回归挂哪条流程（追加后 T0 自动跑否）」本件备方案+可执行跑器。

## 方案
- T0 六步写死命令/过线/红时动作/预算（合计预算 28,000ms，实测约 3.1–3.5 秒）：
  深查（重复 id=0、坏锚点=0）/完整性/脚本语法/守卫探针（反证守卫活着）/索引自愈/搜索探针。
- 触发点四处：A 追加后即跑（推荐，红 exit2 挡交付登记）/B 主席验收轮/C 双账检查点/D cron 兜底。
  A 须六线追加脚本统一改造、D 须装 cron，均属挂载裁定——本件不私改、不装、不冒充已自动。
- 并行防踩踏：锁文件合并（后到者读同一记录）、锁龄超 120 秒判死锁可破并登记、
  哈希未变且上次绿 `--if-changed` 跳过登记不刷假绿。
- 红分诊：逐名登记、红不垫绿、守卫探针红停追加、连续两轮同红升级指挥官。

## 实物（驾驶舱 files/）
- 核心 `cockpit-t0-autorun-scheme-core.mjs` 7,301B sha256 前缀 `ae64f481`：六步/四触发/合并/分诊+校验器。
- 跑器 `cockpit-t0-autorun.mjs` 5,908B sha `131dc321`：可执行 T0-only，锁合并+哈希跳过+索引自愈两轮。
- 生成器 `cockpit-t0-autorun-scheme-plan.mjs` 828B sha `151367ae`；方案件
  `cockpit-t0-autorun-scheme-2026-12-22.json` 5,526B sha `4d4cf603`（前置八件实查缺失 0）。
- 界面节 `cockpit-t0-autorun-scheme-section.html` 1,475B sha `f796b5be` 已追加进驾驶舱 1 处，
  fetch 真快照、file:// 回退内嵌样本明示。
- 验证 `verify-cockpit-t0-autorun-scheme.mjs` 3,211B sha `005e46a1`：实跑 **26 pass / 0 fail**，追加后回读复跑仍 26/0。
- 运行记录 `cockpit-t0-autorun-run-2026-12-22.json` sha `ee8ef823` + 状态件 `cockpit-t0-autorun-state-2026-12-22.json`。

## 首跑抓两口径（如实登记）
1. 守卫探针带第三参 `x=1` 被当脚本文件路径读抛错 exit1（t0t1 跑器同病但未设闸）；
   改不带脚本参，守卫拒已存在 id exit2 反证成立。
2. 索引 stale 在 index/external 间翻转（六线并行写入 churn）：T0 判 `indexStale`
   （--once 自愈最多两轮），`externalStale` 登记 churn 警告归部署前 G6 闸静默窗重扫，不冒充 fresh。

## 真跑结果
- 修正后跑器绿：gatePass=true、reds=[]、totalMs 3,476、healedStale=true。
- `--if-changed` 哈希未变正确跳过（skipped-unchanged）。
- 本节追加后立刻狗粮自跑 T0：gatePass=true、totalMs 3,148、重复元素 id 0、坏锚点 0。
- 守卫自查：追加前 `chair-pre-append-guard.mjs cockpit-t0-autorun-scheme <脚本>` pass exit0；
  追加后驾驶舱 5,021,562B（并行增长，报告时重数），本节 1 处。

## 边界照实
`installed=false`、`cronInstalled=false`、`scriptsModified=false`、`ruling=null`、
`deployAllowed=false`、`productionReady=false`、`selfClosed=false`。未挂载、未部署、截图未做。

## 待指挥官裁
触发点取舍与六线追加脚本统一改造时点、cron 兜底装否与频次、
红时挡交付登记执行口径、跑记录留存落点与保留份数。
