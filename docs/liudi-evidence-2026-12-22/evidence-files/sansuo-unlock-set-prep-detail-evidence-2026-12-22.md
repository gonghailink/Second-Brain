# S3 真功能交付证据：采集解锁集预备方案细化（2026-12-22）

停刷模板，待指挥官验收，不自销账。只备预备序，不代裁、不首抓、不付费、不部署。

## 补的缺口
关键路径件只给最小解锁集（首抓 P2+P5+P4、验收再加 P7）与裁前零后悔预备 6 件列名，
每项裁定信须带什么字段、部分裁定解锁到哪、6 件预备逐件注入点/验收闸/停报、解锁状态机全靠自觉。本件细化。

## 实物（comms-methods/）
- 核心 `sansuo-unlock-set-prep-detail-core.mjs` 9,642B sha256 `8d8560b3`：解锁四项规格
  （裁定字段含 rulingLetterId、部分裁定口径、裁前可备）、预备 6 件逐件规格
  （注入点/验收闸/停报，与关键路径件 preRulingWork 逐件对版错位报错）、
  解锁状态机 assessUnlock（pending/partial/ruled，未裁恒挡、解锁≠放行首抓）、提案校验器。
- 方案件 `sansuo-unlock-set-prep-detail-2026-12-22.json` 7,068B sha `00978360`：核心实跑生成，
  前置六件实查存在/字节/哈希，缺失 0；解锁项名称/方案件与批次序件实读对版。
- 验证 `verify-sansuo-unlock-set-prep-detail.mjs` 3,128B sha `f1f9a785`：实跑两遍 **26 pass / 0 fail**；
  回归关键路径 verify 22/0 未破。

## 要点
- 首抓闸：P2 试点档+经济体+年份+操作人 / P5 落存档位+根路径+保留 / P4 版本钉16字段+登记落点，
  三项全 ruled（带裁定信 id）才解锁 E3 入口；验收闸再加 P7 八节定版。
- 部分裁定只解锁覆盖面：如 P2 只裁档位未点名，只许 E2 干跑不许首抓；P5 未定根路径只许骨架干跑。
- 解锁≠放行：全解锁后 captureAllowed 恒 false，首抓须另有裁定信。
- 裁定过期重确认 30 天为提案，ruling=null。
- 现状实算：四项全 pending，首抓/验收均未解锁，缺项逐名列出不垫绿。

## 校验器拒（实测全拒）
自代裁、开首抓、付费、冒称 productionReady/已执行、解锁项缺件、J1 保留项混入、
裁定字段缺 rulingLetterId、无部分裁定口径、预备件数不齐/规格不全、三锁/登记冒称。

## 边界照实
status=pending-commander-ruling、ruling=null、captureAllowed=false、firstCaptureDone=false、
paid=false、executed=false、productionReady=false、完整三锁 0/17、本地登记 0/83。

## 待指挥官裁
解锁集 P2/P5/P4 先裁确认与逐项字段定版、P7 在 E7 前裁齐、裁定过期重确认天数、
裁前零后悔预备 6 件开工确认、部分裁定登记落点；付费/商用停报 James。
