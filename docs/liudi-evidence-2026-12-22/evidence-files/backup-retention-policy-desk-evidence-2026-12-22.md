# S5 备份保留策略台 — 证据（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署，不碰真包/凭证，不删除任何文件。

## 真功能
- 录入：packId/建立日/档位（E0永久、E1三年、E2一年、E3九十天，提案口径）或自定义 retentionDays/owner/legalHold。
- 计算：到期日、剩余天数；状态机 permanent / active / expiring-soon（≤30天）/ expired-awaiting-ruling / legal-hold（覆盖到期）/ tier-unassigned（到期 null 不垫数）。
- 永不删除：deleteAllowed 恒 false；带 delete/purge/destroy 意图或凭证/明文字段的录入整条拒收；重复 packId 拒，显式 replace 才覆盖。
- 校验器拒 13 类：未知档位、保留天数非正整数、档位与天数不一致、建立日在未来、坏日期、缺 owner/packId、删除意图、凭证字段、内容字段、legalHold 非布尔等。

## 现状真数（核心实跑生成）
- 2 包：GitHub 包 2026-12-19 / 526,741B、网盘包 2026-12-17 / 518,508B。
- 档位未定 2/2，到期等裁 0；档位定版待指挥官裁（介质三决策归 James）。
- recoverableProven=false，四证 0/4，ruling=null，productionReady=false。

## 实物（comms-methods/）
- 核心 backup-retention-policy-desk-core.mjs 5,665B sha256 e1a11560
- 台账 backup-retention-policy-desk-2026-12-22.json 1,223B sha 499e78b2 + .md 523B sha 425f7c8b（核心实跑生成）
- 验证 verify-backup-retention-policy-desk.mjs 3,324B sha 629e0277：两遍 35 pass / 0 fail（首遍一处测试日期算错已修测试、核心未改）
- 改前快照 /tmp/s5-retention-bak/

## 待裁
档位口径定版、两包逐包定档与 owner 点名、到期处置流程（本台只标记不删）；介质三决策归 James（钱只列不买）。
