# S5 备份恢复台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
恢复运行登记 + 恢复前六腿闸推导（指纹齐/哈希已知/目录齐/解密已验/批准人≠操作人/沙箱目标），不信自报；结果由闸+逐检查项 expected 对 observed 推导：done 但闸未清判 gate-violation 永不算成功，检查失败判 failed-checks，全过判 succeeded-sandbox。production 目标无裁定引用整条拒（James/指挥官开闸）；自报 verdict/passed/usable、凭证、金额字段整条拒。台只登记判闸，永不执行恢复。

## 实物（comms-methods/）
- 核心 backup-restore-desk-core.mjs 7,828B sha256 bb9da575
- CLI backup-restore-desk.mjs 1,453B sha 7b829518（无参出台账；--check 只校验，自报 verdict 实测拒收 exit1）
- 台账 backup-restore-desk-2026-12-22.json 902B sha dc7564ab + .md 588B，CLI 实跑生成
- 验证 verify-backup-restore-desk.mjs 3,277B sha 23a82687：25 pass / 0 fail

## 现状真数
登记恢复运行 0（真运行未开，合成只在验证）；两包沙箱恢复闸均 gate-blocked，各缺指纹齐/哈希已知/目录齐/解密已验四腿（pack-2026-12-19 GitHub 腿 526,741B；pack-2026-12-17 网盘腿 518,508B）；指纹仍缺 14 字段；四证 0/4，recoverableProven=false，ruling=null，executed=false，productionReady=false，未部署。

## 待指挥官裁
六腿闸口径定版、首轮沙箱真恢复排程与唯一操作人（指纹登记齐后）、production 开闸裁定引用格式；介质三决策与购买归 James（钱只列不买）。
