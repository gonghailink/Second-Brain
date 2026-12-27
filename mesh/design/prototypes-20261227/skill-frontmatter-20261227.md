# 技能 frontmatter 补丁样机（2026-12-27 S5）

判定：6 件无 frontmatter 自建技能补丁样机建成并亲跑自测 31/31、6/6 patch `git apply --check` 过；**未套用到技能本体**，待指挥官裁统一补后唯一操作人套用+回读。sellable=0、charging=false。

## 亲核
- begin ack 2026-12-27 09:31:52 北京时间、taken 09:31:53，真延迟 40.87 秒，latency_unknown=false，开工行 09:31:55。
- 仓头亲核：sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8），与派单仓头一致；triad all PASS；REFERENCE 24,699B 子弹头 grep=1。
- 自建技能 18 件亲点：12 件已有 frontmatter（键恰 name+description 两键），6 件无：all_language_retrieval、approval_channel_discipline、external_skill_fusion、immediate_implementation_dispatch、metered_database_read_guardrail、obsidian-wiki-brain——与技能中心盘点（09:00）逐件对版。

## 样机
- 脚本 `wiki/scripts/skill_frontmatter_proto.py` 4,022B，sha256 `6fbb5df1…f120`；补丁目录 `wiki/skill-frontmatter-patches/` 6 件。
- 每件只在文件头加 `---\nname: <目录名>\ndescription: <一句触发描述>\n---\n\n`，正文逐字节不变（strip FM 后与原件相等，自测逐件验）。
- 校验五项/件：FM 在位、name=目录名、description 非空≥20字、正文逐字节一致、恰两键；另负例：已有 FM 件拒绝重复加。合计自测 31/31 exit 0。
- description 来源：approval/immediate/obsidian 沿用技能目录现行描述压缩，all_language/external/metered 按各自 SKILL.md 标题节归纳，不新造能力宣称；套用前指挥官可逐句改。

| 技能 | 原件B | 加FM后B | patchB | patch sha256前12 |
|---|---|---|---|---|
| all_language_retrieval | 3,450 | 3,667 | 385 | aadbdefb52ee |
| approval_channel_discipline | 8,295 | 8,607 | 492 | dcfcab5b908a |
| external_skill_fusion | 10,110 | 10,370 | 429 | 2caeb1a72183 |
| immediate_implementation_dispatch | 19,996 | 20,316 | 540 | 0fc8c9775346 |
| metered_database_read_guardrail | 6,088 | 6,335 | 452 | cc05f48eee73 |
| obsidian-wiki-brain | 7,512 | 7,731 | 614 | 024b650bbe5d |

- 复跑：`python3 wiki/scripts/skill_frontmatter_proto.py`（重生成补丁+自测）；套用验：临时副本 `git apply --check -p1 <patch>` 6/6 exit 0（本单亲跑）。

## 边界与下一步
- 只做样机+补丁，未改 6 件技能本体、未推仓、未发信、未部署、未收费、未碰 D1、未删件、未弹新卡。
- 注意：obsidian-wiki-brain / approval / immediate 三件属同步面，套用须走 canonical 同步防整点镜像覆盖（同 REFERENCE 教训），唯一操作人+套后回读三数（字节/sha/grep name）。
- delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。不自销账，待指挥官验收。
