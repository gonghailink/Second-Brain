# S5真功能证据：备份目录台（2026-12-22，待指挥官验收，不自销账）

## 做成的工具
- 核心 `backup-catalog-desk-core.mjs` 6,894B sha256 `8a8d2b30`：每包文件目录清单登记校验（路径穿越/绝对路径/目录路径/重复路径/坏哈希/负字节/凭证与自报 complete·usable·recoverable 类字段整条拒）、完整性推导（文件数/总字节对申报值、哈希覆盖、缺口逐名，不信自报）、按路径查、两包目录对比（新增/删除/变更/不变/哈希未知不垫绿）、目录指纹（排序后 sha256）。
- CLI `backup-catalog-desk.mjs` 1,446B sha `337e44be`：无参出台账、`--check` 只校验推导（自报 complete 实测拒收 exit1）、`--find` 查路径。
- 台账 `backup-catalog-desk-2026-12-22.json` 626B sha `c617a9e1` + `.md` 381B，CLI 实跑生成。

## 现状真数
- 已知 2 包：pack-2026-12-19（GitHub 腿 526,741B）、pack-2026-12-17（网盘腿 518,508B）；目录登记 **0/2**，两包缺口均为 catalog-not-registered；判定 `catalog-gaps-open`。指纹仍缺 14 字段，合成目录只在验证里不入真账。

## 验证
- `verify-backup-catalog-desk.mjs` 3,093B sha `395a0da4`：实跑两遍均 **20 pass / 0 fail**（完整性推导、缺口、拒收 7 类、查找、对比、指纹稳定、真台账）。

## 边界照实
目录齐≠可恢复，四证 **0/4**，`recoverableProven=false`、`productionReady=false`、`ruling=null`、`executed=false`；不碰真包、不碰凭证、不部署。

## 待指挥官裁
目录登记口径（申报文件数/总字节来源）、真目录登记排程与唯一操作人（指纹登记齐后）、目录指纹入四证哪一证；介质三决策归 James（钱只列不买）。
