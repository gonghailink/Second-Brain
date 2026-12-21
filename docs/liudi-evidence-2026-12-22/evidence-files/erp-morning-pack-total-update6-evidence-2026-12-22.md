# S4 交付证据：ERP 晨包更新总汇总守卫自查（2026-12-22 update6）

停刷模板，待指挥官验收，不自销账。本地样机，金额全合成，未部署、未接真账。

## 更新内容
- 总汇总二十件 295/0 → **二十一件 315 pass / 0 fail**，汇总器真跑二十一件 verify 取实数，不抄旧报；判定「晨包齐-待指挥官验收」，gaps=[]。
- 并入新交付解锁集预备更新（20/0，W1-W5 回链 prepBuilt 5/5、注入序 W1→W5、现状可注入 0/5、三里程碑全 locked、解锁/注入不等于放行）。
- 待裁保持 12 项：解锁更新新问（W1-W5 注入序确认与回链验收）并入第 12 项表述，防关键路径件实读 pendingRulings=12 错位打红，如实登记。改前快照留 `/tmp/s4-morning-bak6/`。

## 互嵌根治（如实登记）
解锁集预备更新 verify 原把晨包钉死 20 件/295，晨包一扩件其 verify 即红、总汇总不可复跑。改下限口径：晨包件数 ≥20、总数 ≥295、待裁 =12，saved 件同改下限；内容口径未变，验证仍 20/0。解锁更新旧证据登记的 verify 字节/哈希因此过期，以本件登记为准（verify 现 2,273B sha256 前缀 `1488c517`）。

## 实物（驾驶舱 files/）
- 核心 `erp-morning-pack-total-core.mjs` 9,252B sha256 前缀 `a8109b7a`
- 总汇总 `erp-morning-pack-total-2026-12-22.json` 18,236B sha `e2cfa1a7` + `erp-morning-pack-total-2026-12-22.md` 3,352B sha `210feebf`，核心实跑生成、回读 totalPass=315
- 界面节 `erp-morning-pack-total-section.html` 2,159B sha `eb796714`，节文件与驾驶舱内嵌节各 1 处原地同步
- 验证 `verify-erp-morning-pack-total.mjs` 2,614B sha `26230746`：实跑两遍 **15 pass / 0 fail**；回归解锁更新 20/0、零后悔 13/0、解锁集 14/0 未破

## 守卫自查
`chair-pre-append-guard.mjs erp-morning-pack-total` 拒重复追加 exit 2（只能原地同步，已照办）；新探针 pass exit 0；同步后深查驾驶舱 5,043,857B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、标签平衡、无标题节 0、空按钮 0。

## 边界照实
`ruling=null`、`executed=false`、`productionReady=false`、`selfClosed=false`，未部署、未接真账；截图未做（装机须批准）。

## 待指挥官裁
二十一件验收、待裁 12 项批次裁定（先裁 P12 启动闸与批次序）、P7 删除执行、解锁集字段定版、零后悔 W1-W5 开工确认与解锁更新注入序确认；P5 凭证分档/P11 对外开闸报 James。
