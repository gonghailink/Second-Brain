# S5 真功能交付证据：备份介质决策台（2026-12-22）

待指挥官验收，不自销账。不购买、不开账号、不绑卡、不部署；金额未核价恒 null，只列成本档。

## 做成什么（可用工具）
- 核心 `backup-media-decision-desk-core.mjs` 3,096B sha256 `ac1c1020`：读介质决策包，15 个组合（介质 A/B/C × 云 A1/A2/A3 × 存放 家里/异地/两地）逐个打分排序（气隙+腿数+份数+隔离），逐组合警告（无气隙/单腿/隔离打折/云腿悬空/家里同险），成本档列示、amount=null，`purchaseAllowed/accountOpenAllowed/paymentBindingAllowed` 恒 false；决策卡生成（指纹第零步先行）。
- 命令行 `backup-media-decision-desk.mjs` 1,083B：无参出全组合对比表 JSON+MD；带参（如 `A A1 both`）出单组合决策卡，实跑过。
- 对比表 `backup-media-decision-desk-2026-12-22.json` 13,601B sha `b19b7462` + `.md` 1,487B，核心实跑生成回读对版。

## 实算结果
15 组合排序：榜首 A+A1+两地 10 分（气隙/3腿/2份/全隔离，成本档 low，无警告）；B+两地 9 分成本档 lowest 无警告；C 只用云垫底 2-4 分（无气隙+单腿警告）。A1 需新账号+绑卡已逐名标出，团队不代开。

## 验证
`verify-backup-media-decision-desk.mjs` 2,332B：实跑两遍均 **21 pass / 0 fail**（15组合/排序/amount恒null/永不购买/五类警告/A须选云/未知拒/决策卡/现状照实/落盘对版）。

## 现状照实
四证 0/4、`recoverableProven=false`、`productionReady=false`、`ruling=null`、status=pending-james-decision。James 回三件（介质+云+存放+有无刻录机）即可定版；不定则不可变落位悬空、演练不能开。

待裁：James 三决策（钱只列不买）；指挥官验收打分口径。
