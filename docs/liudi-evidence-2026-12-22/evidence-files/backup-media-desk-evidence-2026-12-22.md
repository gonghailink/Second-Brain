# S5 备份介质台证据 2026-12-22（待指挥官验收，不自销账）

与既有介质决策台（选型打分）分工：本台登记实有介质腿并推导健康，不选型、不购买、不部署、不碰真包/凭证。

## 实物（comms-methods/）
- 核心 backup-media-desk-core.mjs 6,611B sha256 `ac5872f7`
- CLI backup-media-desk.mjs 518B sha `b89ed260`（无参出台账；--check 只校验不写，自报 usable 实测拒收 exit1）
- 台账 backup-media-desk-2026-12-22.json 1,640B sha `160c2fae`（核心实跑生成）+ .md 552B
- 验证 verify-backup-media-desk.mjs 2,825B sha `199f04a4`：实跑两遍均 27 pass / 0 fail，记账后回读复跑见开关账

## 真功能
- 介质登记校验：种类/存放/状态枚举、故障域、不可变/气隙布尔、容量/已用、日期、持包席、包清单；云介质冒充气隙、在线种类冒充气隙、已用超容量、未来日期、重复包、路径包、凭证/内容/金额/购买/自报 usable 类字段整条拒收。
- 健康推导不信自报：不可变腿就绪须 active+不可变+气隙或异地+30天内验证（提案口径）+容量余量≥10%（已知时）+刷新未逾期，缺项逐名列 gaps。
- 登记闸：同 id 同字段幂等、异字段冲突停闸报指挥官，不覆盖。

## 现状真数
- 实有 2 腿：github-leg（包 2026-12-19，526,741B）、nexuscloud-leg（Cloudflare 域，包 2026-12-17，518,508B）
- 不同故障域 2；不可变 0；气隙 0；不可变腿就绪 0；判定 no-immutable-leg；容量未核实 null 不垫数；两腿 never-verified

## 边界照实
介质登记齐≠可恢复；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，purchaseAllowed=false，amount=null；指纹仍缺 14 字段；持包席未点名。

待指挥官裁：健康口径（验证新鲜 30 天/余量 10%）定版、A/B 持包席点名与验证排程；介质三决策与购买归 James（钱只列不买）。
