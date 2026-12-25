# Skill一包推清单终版备（liudi-skill-finalbundle-s6-1225，2026-12-25 19:44 CST）

James令先把Skill施工完、应用起来。本件=一包推清单终版备：S1一包推后差集重算、终版待推包构成、推前动作。**只备包不推仓、不自销账；等S1回读交付行落账后主席裁定再推终版包。**

## S1一包推现状（实查）
- repo `gonghailink/Second-Brain` `origin/main`=`cf17f6f59c408c282d7a4501e4bb8dee5a6fec2a`（2026-12-25 19:43:16 +0800「Skill应用一包推 liudi-skill-push-s1-1225 清单19+清单+manifest/derived22/concepts差集共45件 sync-manifest重生成58件对账」）。
- 开关账S1只有19:40:32开工行，**交付/回读行未落账**——推仓已见commit，逐件回读数待S1交付回报，本件不冒充回读完成。
- 指挥官主体已应用 verify 12/12（James转述）；LIUDI147已发请sync_verify对账。

## 终版差集实数（实跑逐件bytes+sha256，19:44快照）
- 同步候选集 80 件（排除 chair主席页/commander镜像/merged副本/simplemem试点盲测未过/pycache/锁文件 共202件）。
- repo `skill-brain/wiki/` 59 件；同版 **53**、异版 **6**、本地新件 **21**、仓有本地无 **0**。
- 新件21含 `dual-ledger-2000-prep-20261225.md`（4783B，双账备数非Skill件）——**不入Skill终版包**，另行处置。
- Skill终版待推 = 异版6 + 新件20 + 本清单1 = **27件**（推前以实物重算为准，并行线仍在落件）。

## 异版更新件（本地新版）
| repo路径 | 本地bytes | 本地sha256(前16) | 仓bytes |
|---|---:|---|---:|
| `skill-brain/wiki/bundle-sync-manifest.json` | 17455 | `f506eab89a049708` | 13323 |
| `skill-brain/wiki/hot.md` | 2760 | `104fe7a0bcc46aff` | 2720 |
| `skill-brain/wiki/log.jsonl` | 24623 | `ad515d90c6cf8d60` | 16490 |
| `skill-brain/wiki/scripts/merge_skill_brain.py` | 8362 | `ce40044b01b55acf` | 7167 |
| `skill-brain/wiki/scripts/progress_sync.py` | 12010 | `5267915721931cb9` | 11099 |
| `skill-brain/wiki/scripts/sync_verify.py` | 7436 | `8d8e439fcf89d6b0` | 6957 |

注：hot/log/bundle-sync-manifest为活账件，本件deliver后即再变，推前必须重生成sync-manifest并以推时实物为准，不照抄本表hash推。

## 新件（本地有仓无）
`derived/会员.md` 2038B、`scripts/compile_preserve.py` 4526B，及 skill-* 报告18件：alias3564/checkletter1753/close-checklist4108/compile-rule3579/concepts2129/daily-trigger6734/daily2-4227/diff-close10657/evolve-rules6626/keywords4787/manifest-regen2849/member-bridge2965/merge-preserve2533/reference-manifest2373/search-retest5126/trigger-use3038/verify-fix2581/wake-drill4039（bytes为19:44快照）。

## 终版包推前动作（主席裁定后一包推）
1. 等S1回读交付行落账（45件逐件bytes/sha对版数），未回读不推终版包防双推撞head。
2. 重拉origin/main head复核差集（本件快照后新落件并包，不散推）。
3. 重生成 `bundle-sync-manifest.json` 按终版候选集（80件口径剔dual-ledger备数件），log哈希链verify chain_ok，hot check fresh。
4. 一包推27件（一施工一卡）；推后逐件回读，指挥官sync_verify exit0才报团队同版，不对版点名当轮修。
5. 不入包：chair页、commander镜像、merged副本、simplemem试点（盲测未过门：命中≥90%/错记0/省≥50%才扩）、dual-ledger备数、锁文件、pycache。

## 诚实标注
备包完成≠已推仓≠团队同版≠指挥官验收；S1回读待交付行、SimpleMem等封存盲题、语义搜索embedding DEGRADED未通、脑目录卡未登记。真数未翻（delivered=0、chainClosed=0），不自销账、不碰D1。
