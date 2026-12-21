# S5 备份包新鲜度台证据 2026-12-22

待指挥官验收,不自销账。不碰真包、不碰凭证、不部署、不购介质。

## 做成的工具
- 核心 backup-pack-freshness-desk-core.mjs 3370B sha256 558d655e: 两包年龄/落后天数/ok-warn-alarm判定,阈值可配,录入校验拒未来日期/坏日期/坏字节/缺腿/重复id/凭证内容类字段;CLI 带日期参数出判定JSON。
- 台账 backup-pack-freshness-desk-2026-12-22.json 961B sha ab0d1aa2 + .md 575B,核心实跑生成回读对版。

## 现状真数(2026-12-22)
- GitHub包 2026-12-19 526741B 年龄3天 warn
- 网盘包 2026-12-17 518508B 年龄5天 alarm
- 两腿落后2天 warn;总体 alarm:停报指挥官,先补新包再谈恢复证明
- 阈值提案:年龄 warn>=2 alarm>=4;落后 warn>=2 alarm>=4,待指挥官定版

## 验证
- verify-backup-pack-freshness-desk.mjs 2462B sha ede54165,实跑两遍 19 pass / 0 fail,记账后回读复跑见开关账。

## 边界照实
- 新鲜度只证包新旧不证可恢复:recoverableProven=false,四证0/4,productionReady=false,ruling=null,executed=false。
- 指纹仍未登记缺14字段;介质三决策归James(钱只列不买)。

待指挥官裁:新鲜度阈值定版、新包补包时点与唯一操作人、报警动作口径。
