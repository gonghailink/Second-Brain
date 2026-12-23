# 备份恢复演练干跑脚本包证据（2026-12-23，S5，待指挥官验收，不自销账）

接口卡五栏：归件=器官backup｜功能=备份恢复演练干跑脚本(真包目录只读扫描/选包哈希/七步闸门清单/停在解密闸前,只读本地不解密不碰凭证不真写)｜输入=本地Second-Brain克隆backups/真目录+干跑日期2026-12-23｜输出=干跑报告JSON+一页｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不真恢复。

## 真缺口（停双账/验收轮刷，主席令换真缺口）
演练台（backup-restore-drill-desk-2026-12-23）有状态机、登记骨架有静态校验，但没有能对真包目录一键干跑的脚本：真演练派工前选哪包、密文哈希多少、缺哪天、步骤走到哪道闸必须停，无实跑件，只能靠人读台面。本件补干跑脚本层（CLI+核心），只读扫描真目录，解密闸前硬停。同名件施工前开关账命中0。

## 干跑实跑（--write，2026-12-23）
- 真目录29包，最新 `brain-2026-12-23.json.gpg` 528796B，密文sha256前缀 cddf3d115ae6bc4f（只读实算，不解密），距干跑日0天。
- 缺失3天逐名：2026-11-27、2026-12-11、2026-12-20，不掩盖。
- 七步：S1选包pass／S2哈希登记pass／S3连续性pass（缺失逐名）／S4隔离计划planned（五项清单只列不冒充已隔离）／S5解密闸STOP硬停（口令面保留域升James）／S6 entries≥30 pending-after-gate／S7回滚计划planned。
- 判定 `dry-run-ready-blocked-at-decrypt-gate`：干跑准备齐，卡在解密闸；四证仍 **0/4**，真演练通过0，recoverableProven=false。
- CLI拒绝 `--execute/--decrypt/--restore` exit2（实跑验过）；`--write` 只写本地状态+一页，不真写远端。

## 验证
- 本件 **30 pass / 0 fail**（真数对版/确定性/缺失日算法/篡改12例整拒/CLI拒绝3例）；记账后回读复跑见开关账。
- 回归：恢复演练台 26/0 未破。

## 实物（comms-methods/）
- 核心 backup-restore-drill-dryrun-2026-12-23-core.mjs 7694B sha256 9cfc387c
- 验证 verify-backup-restore-drill-dryrun-2026-12-23.mjs 2796B sha256 1ccdf314：30/0
- 一页 backup-restore-drill-dryrun-page-2026-12-23.md 1379B（--write实跑，未发送）
- 状态 backup-restore-drill-dryrun-status-2026-12-23.json 2327B（--write实跑）
- 证据 backup-restore-drill-dryrun-evidence-2026-12-23.md（本文件）

## 诚实边界
干跑齐≠已真演练≠已恢复≠四证齐（仍0/4）；executed/decrypted/credentialsTouched/remoteWritten/deployed/accepted/sent全false，ruling=null。待指挥官裁：干跑脚本是否入真演练派工必跑、真演练派工时点；口令面/secret保留域升James。
