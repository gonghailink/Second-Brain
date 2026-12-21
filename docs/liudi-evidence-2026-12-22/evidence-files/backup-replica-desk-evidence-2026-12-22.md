# S5 备份副本台证据 2026-12-22（待指挥官验收，不自销账）

与介质台（实有腿健康）、同步台（落后判定）分工：本台按包算副本账——每包几副本、跨几个故障域/介质类、异地/不可变/气隙/哈希已知/新鲜验证各几份，3-2-1 提案口径推导不信自报。不碰真包、不碰凭证、不购买、不部署。

## 实物（comms-methods/）
- 核心 backup-replica-desk-core.mjs 7,217B sha256 `cca0de57`
- CLI backup-replica-desk.mjs 1,587B sha `71cfc56a`（无参出台账写 JSON/MD；--check 只校验一条，自报 meets321 实测拒收 exit1）
- 台账 backup-replica-desk-2026-12-22.json 2,106B sha `1bd8356a`（核心实跑生成）+ .md 863B sha `eb446dd1`
- 验证 verify-backup-replica-desk.mjs 3,398B sha `4dcbfd00`：实跑两遍均 25 pass / 0 fail，记账后回读复跑见开关账

## 真功能
- 副本登记校验：包/介质/种类/存放/故障域/不可变/气隙/字节/64位哈希（可 null）/验证时间/持包席；云或在线种类冒充气隙、坏哈希、未来日期、零字节、凭证/内容/金额/购买/自报 meets321·usable 类字段整条拒收。
- 登记闸：同 id 同字段幂等、异字段冲突停闸、同包同介质重复副本停闸，不覆盖。
- 按包推导：副本数、故障域、介质类、异地/云、不可变、气隙、哈希已知、新鲜验证（30天提案）逐项计数；同包副本字节或哈希不一致判 replica-divergence-halt 停闸不取舍；3-2-1 提案（≥3副本/≥2介质类/≥1异地）加不可变/哈希/验证缺口逐名列 gaps。

## 现状真数
- 副本 2、包 2：pack-2026-12-19（GitHub 腿 526,741B）、pack-2026-12-17（网盘腿 518,508B），两包各 1 副本、单副本包 2
- 达 3-2-1 提案 0；不可变副本 0、气隙 0、哈希已知 0；分歧包无；判定 replica-gaps-open
- 每包缺口：copies-1<3、media-kinds-1<2、no-immutable-copy、hash-unknown-1、no-fresh-verified-copy

## 边界照实
副本齐≠可恢复；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，purchaseAllowed=false，amount=null；指纹仍缺 14 字段，持包席未点名。

待指挥官裁：3-2-1 提案口径与验证新鲜 30 天定版、补副本排程与唯一操作人（先补哪包、补到哪腿）、A/B 持包席点名；介质三决策与购买归 James（钱只列不买）。
