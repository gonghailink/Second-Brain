# Skill 编译规矩：keywords/aliases 二行重编保留（S3, 2026-12-25 19:41）

> James 令：先把 Skill 施工完、应用起来，进化才是一切效率。承 S3 keywords 报告遗留缺口「重编 derived 时若编译器不保留此二行会丢失」，本席把保留装进编译脚本+规矩并实测。不自销账，待指挥官验收。

## 规矩（已入正本章法）

- `obsidian-wiki-brain/SKILL.md`「增量编译」新增第 5 条：keywords/aliases 二行是编译层人工归属的日常词路由行（专格唯一归属，搜索优先认此二行判专格），重编 derived 页必须原样保留、不许丢不许改词不许双行；优先级=源显式二行 > 旧 derived 已归属二行 > 无（不发明垫词，缺行如实报缺待人工归属）；交付前跑 check 二行齐才算过。SKILL.md 现 7512B sha256:819531131cff（改前快照 `snapshots/obsidian-wiki-SKILL.md.20261225-1941-compile-rule.bak` 6915B）。
- 两种现行写法都认：页头列表行 `- keywords:` / `- aliases:`（derived22 22 格）与 frontmatter 行 `keywords:` / `aliases:`（10h 薄格）；保留连同写法与锚点（前一行）一起记，注入回原位，锚点不在时 frontmatter 写法插回 frontmatter 末尾、列表写法插到 links/claim 行后；注入先剔同名旧行，幂等不出双行。

## 编译脚本（已装）

- 新模块 `wiki/scripts/compile_preserve.py` 4526B sha256:9c8afcf46caf：`extract_preserved` 抽二行（值/写法/锚点）、`inject_preserved` 幂等注入、`preserve_on_recompile(old, new, source_text)` 重编入口（源优先）、`check <derived目录>` 逐页报二行在/缺（index.md 除外，缺行 exit 1）。
- 现行编译脚本 `pilot/manifest_incremental.py` 已接线：重编覆盖前先读旧 derived 页，产物经 `preserve_on_recompile` 再落盘。现 3666B sha256:ae2d1e430716（改前快照 `snapshots/manifest_incremental.py.20261225-1941-compile-rule.bak` 3216B）。py_compile 两件过。
- derived22 页本身无本地重编脚本（页由合并/织链产生），今后任何重编/合并替换 derived 页须走同一 `preserve_on_recompile` 入口——此句已在 SKILL.md 第 5 条写死，合并脚本未改（如实标，待指挥官裁是否同装 merge 脚本）。

## 实测（真跑，非口头）

1. 现行二行齐：`compile_preserve.py check wiki/derived22` → `pages=23 both_lines=23 missing=0` exit 0。
2. 剥行重编恢复：逐页模拟不懂保留的编译器（先剔除二行）再走 `preserve_on_recompile` 注入，23/23 与原页逐字节一致；重复注入 23/23 幂等不变、无双行。
3. 编译脚本本体强制重编：/tmp 副本给 1 页 derived 人工归属二行后 `manifest_incremental.py --force` 全量重编 18 源（0.0625s），该页二行原样保留、其余 17 页无二行不发明、双行页 0。真 pilot 目录未在原地强跑（避并行线 manifest 漂移），副本实测如实标。
4. 优先级/不垫词：源显式二行盖过旧页二行实测过；源与旧页都无二行时新文本原样返回、不发明。

## 诚实标注

- 只改编译层：新脚本 1 件 + 编译脚本接线 + SKILL.md 规矩 1 条 + 本报告；正本 grids、derived22 23 页、manifest 均未改动（实测只读/副本）；未推仓、未碰 D1。
- 二行保留解决「重编丢失」，不解决词归属对错：会员开关无专格等弱项照 keywords 报告原样，未藏。
- 交付走 hot_auto deliver 记账（append log + 重生 hot + verify）；不自销账，待指挥官验收。真数未翻。
