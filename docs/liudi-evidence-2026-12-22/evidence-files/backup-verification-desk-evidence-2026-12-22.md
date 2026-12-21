# S5 备份验证台证据 2026-12-22（待指挥官验收，不自销账）

与演练记录台（8步演练）、哈希全值台（哈希登记）、副本台（副本账）分工：本台登记每包每次验证运行的检查项，pass/fail 纯由 expected 对 observed 推导，永不信自报。不碰真包、不碰凭证、不购买、不部署。

## 实物（comms-methods/）
- 核心 backup-verification-desk-core.mjs 6,822B sha256 `ddd5ce71`
- CLI backup-verification-desk.mjs 1,719B sha `065168dc`（无参出台账写 JSON/MD；--check 只校验一条并出推导结果，自报 verdict 实测拒收 exit1）
- 台账 backup-verification-desk-2026-12-22.json 4,215B sha `0e2c4894`（核心实跑生成）+ .md 717B sha `e18076a6`
- 验证 verify-backup-verification-desk.mjs 4,900B sha `c6d6797d`：实跑两遍均 26 pass / 0 fail，记账后回读复跑见开关账

## 真功能
- 四法验证运行登记：hash-recheck / catalog-check / decrypt-sandbox / restore-drill，每法两项必填检查（如哈希法 sha256-match+bytes-match），缺项拒收。
- 结果推导不信自报：逐检查项 expected===observed 才 pass，失败项逐名列；自报 verdict/passed/verified/usable 类字段、凭证、金额整条拒收；expected 为 null 拒（不垫数）；验证人=建包人拒（不自验）；未来时间、未知方法、重复检查项拒。
- 登记闸：同 runId 同字段幂等、异字段冲突停闸报指挥官，不覆盖。
- 覆盖推导：逐包逐法最新运行/结果/年龄/新鲜（30天提案），缺口逐名 never-verified / latest-failed / stale-Nd；最新一次失败即该包 halted，早先 pass 不遮；未知包运行逐名列。

## 现状真数
- 已知包 2：pack-2026-12-19（GitHub 腿 526,741B）、pack-2026-12-17（网盘腿 518,508B）
- 登记验证运行 **0**，两包四法全 never-verified，缺口共 8；全新鲜验证包 0；判定 `verification-gaps-open`
- 指纹仍缺 14 字段，未开真验证运行，合成样例只在验证里、不入真账

## 边界照实
验证齐≠可恢复；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，purchaseAllowed=false，amount=null。

待指挥官裁：四法必填检查与新鲜窗 30 天定版、首轮真验证排程与唯一操作人（指纹登记齐后）、失败 halt 处置口径；介质三决策与购买归 James（钱只列不买）。
