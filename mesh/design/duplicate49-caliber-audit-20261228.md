# 数据源 duplicate 49 口径核（S3夜线，2026-12-28）

判定：待补——口径定义与合并规则在代码里已成立且 fail-closed，但 49 个多卡源的具名清单未落仓，去重裁定（保留多卡还是合并删卡）仍待指挥官落字。本核只核口径，不删卡、不改账、不点火。

## 49 是什么（亲核代码，非转述）

- 出处：`mesh/design/data-source-fusion-20261228.md` 目录卡 214 卡 / 127 源、duplicate_source_ids 49；源账核 `src/lib/data-source-ledger-core.ts` `importCatalogueCards` 按 `source_id` 分组，`files.length > 1` 的源计入 duplicates，`duplicate_source_ids = duplicates.length`。
- **49 = 有多张目录卡的源个数，不是多余卡数。** 多余卡数 `duplicate_extra_cards = Σ(card_count − 1)`，214 卡全接受时 = 214 − 127 = **87**。两数不可混报：报「duplicate 49」时必须带口径「49 个多卡源 / 87 张额外卡」。
- 单卡源 = 127 − 49 = 78 个；49 个多卡源共持有 214 − 78 = 136 张卡，平均约 2.8 卡/源。

## 现行合并规则（代码已施工，逐条亲核）

1. **一行一源**：源账 rows 每源一行，`card_count`/`card_files` 保留全部卡文件清单，多卡不丢出处。
2. **许可最严胜**：duplicate 卡许可分面取最严（unverified < conditional_unverified < conditional < open_attribution < public_domain），一张未核卡拖住整源未核，fail-closed。
3. **分类唯一或空**：主类多值冲突进 `category_conflicts` 具名、分类置 null；任一卡分类无效进 `unclassified` 具名原因；次类/geo/level 不一致置 null，不猜。
4. **三锁恒 unverified**：导入不翻锁格；sellable=0、price=null 钉死。
5. **风险面（具名）**：name/official_gate/api_gate/licence_note/country/region 取 `firstClean`（按文件名排序首个非空），多卡不一致时不具名冲突——官方门/API 门分歧会被首卡静默代表。这是口径漏洞，建议补冲突具名（同 category_conflicts 式）后再谈删卡。

## 缺口与待裁

- **具名清单未落仓**：duplicates 数组（source_id/card_count/card_files）只在导入返回值里，仓内无 49 源逐件表；D1 验收项「duplicate 49 具名清单」未闭合。下一步：导入器对真卡跑一遍导出清单落 mesh/design（只读不改卡）。
- **去重裁定待指挥官**：三选项——①保留多卡、源账一行多出处（现行，零删除，推荐维持到三锁推进时逐源核）；②逐源合并删冗余卡（须逐件核许可/门面一致后才可删，删除不可逆，须清单先行）；③拆 source_id（多卡实为不同子源时改 id，须改卡面正本）。未裁前维持①，不删卡。
- Companies House mismatch 1 与 duplicate 口径分开记，不混账。

## 不变

sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0。未删卡、未改账、未首抓、未部署。待主席验收，不自销账。
