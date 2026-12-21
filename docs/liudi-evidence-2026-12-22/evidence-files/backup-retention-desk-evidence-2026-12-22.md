# S5 真功能证据：备份保留台（2026-12-22，待指挥官验收，不自销账）

## 做成的工具
- 核心 `backup-retention-desk-core.mjs` 6,761B sha256 `4350619b`：GFS 保留方案实算——daily/weekly(ISO周)/monthly/yearly 四桶各取桶内最新包，逐包列全部保留理由；legal-hold、最新包、minKeep 地板三重覆盖保护；其余判 prune-candidate（仅提案）。录入校验拒自报 keep/prune/deleteAllowed、凭证/内容/金额字段、未来包、零字节、缺来源；方案校验拒 minKeep=0、负数、未知字段。登记闸同 id 同字段幂等、异字段冲突停闸。
- CLI `backup-retention-desk.mjs` 912B sha `65eec116`：无参出台账、`--check` 只校验（自报 keep 实测拒收 exit 1）、`--apply` 对任意包单+方案实算，均不写文件。
- 台账 `backup-retention-desk-2026-12-22.json` 1,255B sha `ea4abd55`（核心实跑生成）+ `.md` 1,042B。

与保留政策台分工：政策台管分档天数提案与包分档未派；本台把 GFS 方案落到包清单逐包算保留/可清理。

## 现状真数（判定日 2026-12-22 北京，方案 daily7/weekly4/monthly6/yearly2/minKeep3 提案）
- github-pack-2026-12-19（526,741B）：keep，理由 daily/weekly:2026-W51/monthly/yearly/newest/min-keep-floor。
- netdisk-pack-2026-12-17（518,508B）：keep，理由 daily/min-keep-floor（weekly 同 W51 桶由较新包占，如实）。
- 汇总：包 2、保留 2、可清理候选 0、legal-hold 0、保留跨度 2 天。
- 年龄口径：本台按判定时刻向下取整（2/4 天），新鲜度台按日历日（3/5 天），差一天待指挥官统一口径。

## 验证
`verify-backup-retention-desk.mjs` 4,202B sha `f25e4d57`：实跑两遍均 **30 pass / 0 fail**（真数判定、合成 40 包 GFS 分桶、零方案只剩地板、legal-hold 保古包、同日单槽、拒收 8 类、登记幂等/冲突、空清单 span=null 不垫数），记账后回读复跑见开关账。
施工中抓修一处：禁用词 `keep` 误伤方案字段 `minKeep`，改方案校验只扫未知字段后全绿，如实登记。

## 边界照实
可清理候选永不自动删：`deleteAllowed=false` 恒定，删除须裁定+双人批准。`ruling=null`、`productionReady=false`、`recoverableProven=false`、四证 0/4；保留齐≠可恢复；指纹仍缺 14 字段；未部署、不碰真包/凭证、不购买。

## 待指挥官裁
GFS 方案数字定版（7/4/6/2 与地板 3）、年龄口径统一、可清理候选处置流程与唯一操作人、与保留政策台分档并轨方式；介质三决策归 James（钱只列不买）。
