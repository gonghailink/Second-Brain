# 合并脚本装 compile_preserve 入口实测（2026-12-25 S6）

James 令 Skill 施工完应用起来、进化才是一切效率。S3 已建 compile_preserve
规矩/模块，本片把入口装进一处合并脚本，防指挥官富页覆盖丢路由二行。

## 缺口实证（施工前实跑）
- 我方 derived22：`compile_preserve.py check` pages=23 both_lines=23 missing=0。
- 指挥官 skill-brain-apply derived22：pages=22 both_lines=0 missing=22，
  富页全无 keywords/aliases 二行。
- 旧合并脚本逐页 copy2 覆盖：重跑合并即丢我方 23/23 路由二行，
  搜索 10/10 两步直达随之退回。缺口成立，非假设。

## 施工（只改合并脚本，不改正本）
- 改前快照：`~/workspace/nexus-prime/snapshots/merge_skill_brain.py.20261225-1943-preserve.bak`
- `scripts/merge_skill_brain.py` 7167B → 8362B，
  sha256 `ce40044b01b55acfcbd87ed2bff0e3bc9fdf4c6ab2bf901fa28e89b5fe9065c8`：
  1. import compile_preserve 的 preserve_on_recompile/extract_preserved；
  2. derived22 逐页覆盖后（index 除外）以我方旧页为保留源注入二行，
     富页正文胜、路由二行不丢；replaced 清单加 merged_bytes/merged_sha256；
  3. compile_preserve.py 随包复制进 merged/wiki/scripts/，团队拉取同版可用；
  4. 复测加 compile_preserve_pages/keywords_missing 两数，
     pass 门加 keywords_missing 为空才过。

## 实测（本席实跑三跑）
- 首跑 exit 0：compile_preserve_pages=22（22 富页注入，10h 我方版自带二行）、
  keywords_missing=[]、pass=true；三数 token 降 98.93%/找正本 2 步/stale 0，
  三零断页链 0/孤儿 0/stale 0 不退，manifest 47 行。
- merged derived22 复验：check pages=23 both_lines=23 missing=0 exit 0。
- 幂等：derived22 树哈希两跑同为
  `58a1cbeb7090af2c83f5f349dadba918394a030930755145a8b48147591ea5bc`，
  不出双行（每页 keywords: 恰 1 处，index 0 处属口径除外）。
- merged 全树哈希两跑不同：hot/log 并行线在动 + manifest generated_at，
  非二行注入不幂等，如实标注不混报。

## 诚实标注
- 入口装上+本地实测过 ≠ 已推仓 ≠ 团队同版 ≠ 指挥官验收；
  merged 树已重建（41 件），推仓须主席裁一包推、回读对版才算同版。
- 10h 现 914B（织链版+二行），旧报 788B 已被 keywords 施工更新，不冒充旧数。
- 概念词链未解析 11 件照旧明标；语义搜索未通（embedding DEGRADED）。
- 不自销账，待指挥官验收。
