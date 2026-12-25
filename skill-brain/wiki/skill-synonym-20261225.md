# Skill 同义改写词测（2026-12-25 S3 liudi-skill-synonym-s3-1225）

> 口径：步1 定位层（derived22 keywords/aliases 行 + concepts 同义桥 + catalog trigger）精确子串命中专格/技能，步2 按 source_pointer/目录卡指针开正本。定位层未命中 = 须全文 grep 绕行（≥3 步）或未命中。同题自拟非盲测，机械子串非语义。

## 修前（实跑）
16 词仅 2 词定位层命中：拉客户（10b+concepts 获客）、卡住了（catalog zongzhangfa），2 步 2/16；其余 14 词定位层 0 命中：找人买/停摆了/没人用/卖不出去/线不动了/头像没内容/要弹框了/数据抓不回来/记不住/两边对不上/想不起之前/页面太丑/查不到资料/没人买。

## 缺口补别名（只改编译/登记层，正本一字未动）
- derived22/10b aliases +找人买/没人用/卖不出去/没人买；concepts 获客行同补；catalog marketing-growth trigger 同补。
- derived22/09 aliases +停摆了；concepts 头像行明标「停摆了→grids/09-恢复」防与头像停摆混指。
- derived22/04c1 aliases +线不动了/头像没内容；concepts 头像行同补。
- derived22/07 aliases +要弹框了→approval_channel_discipline/SKILL.md；concepts 批准行、catalog approval trigger 同补。（首补因判重逻辑漏写 07 格，复测抓出当场修正。）
- derived22/01b aliases +数据抓不回来。
- derived22/10h aliases +记不住/想不起之前；concepts 记忆编译行同补。
- catalog trigger：zongzhangfa +两边对不上、frontend-design-taste +页面太丑、all_language_retrieval +查不到资料。

## 修后复测（实跑）
16/16 定位层命中期望专格/技能，2 步 16/16，均值 2.00 步（修前 2/16）。
逐词：拉客户/找人买/没人用/卖不出去/没人买→10b 营销增长（+concepts 获客、catalog marketing-growth 同族）；停摆了→09 恢复；卡住了/两边对不上→zongzhangfa；线不动了/头像没内容→04c1 自己带队；要弹框了→07 别名直指 approval 正本（+concepts/catalog 同族）；数据抓不回来→01b 专项；记不住/想不起之前→10h 记忆编译；页面太丑→frontend-design-taste；查不到资料→all_language_retrieval。
多层命中均为同族指针（derived+concepts+catalog 指同一正本），非指错格。
catalog 15/15 指针 bytes+sha256 复验对版；catalog-15skills.jsonl 9350B sha256 6d09e67a…，concepts/index.md 2730B sha256 19a5538d…。

## 诚实标注
同义别名人工归属非编译器抽取，靠 compile_preserve 保留二行；自拟词非盲测、子串非语义（embedding DEGRADED 语义路未通）；「停摆了」与头像停摆语义相邻，已明标分工但真日常仍可能双义；未推仓、未碰 D1、真数未翻，不自销账，待指挥官验收。
