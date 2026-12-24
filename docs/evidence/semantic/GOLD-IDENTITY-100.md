# 金标身份合表 100 行模板（图纸行：语义 0/68）

2026-12-24 立。只本地、不联网、未采集、未冻结；语义真数仍
**0/68**，对照 **0/100**，身份已登记 **0/90**，`price=null`，
未部署。合表落档不销账、不翻 corpus-check 状态、不授权采集。

## 实物

- `gold-identity-100.template.jsonl` 62,159B，sha256
  `525f6ef7ca61607181af3d36a32ec5dda5d33b3f0f1871a3062ecf4a751cb3c8`：
  原 32（`gold-identity-32.template.jsonl`）+ 扩 68
  （`gold-identity.template.jsonl`）合并，一行一题。
- `test_gold_identity_100_template.py` 4,123B：4 测。
- 两张源模板原样保留不删，合表是冻结登记的唯一工作表，
  源表只作对账底稿，禁止两处分别填死再二次合并。

## 合并口径（照 GOLD-IDENTITY-32-PREP.md 合并口径）

1. 合并键 = `origin_qid`，合表 `qid` 与 `origin_qid` 同值
   Q001–Q100 顺序排列、键唯一；扩 68 槽位号 Q01–Q68 只
   留在 `slot_qid` 溯源，不作键、防与原 32 撞号。
2. 新增 `cohort` 标 orig32/exp68；字段其余与源模板同构。
   扩 68 行 `source_class` 由 `corpus-check68.csv` 的 status
   派生（missing_corpus 62 / refusal_clean→refusal 6），
   不另编分类；原 32 行照 2026-12-19 基线原样。
3. 分母账：可答 90（empty_template_not_registered）+ 拒答
   10（refusal_no_gold，Q021–Q024、Q071–Q076，gold_doc=
   NONE、anchors 空，锚入即污染；FAR 照主席裁甲案盲评
   同口径、两边分开报）。source_class 合计 comparable_ok
   15 / missing_corpus 75 / refusal 10；金标 16 类。
4. long-en 5 行（Q026/Q028/Q079/Q080/Q082）带空 `edgar`
   块，notes 明标指挥官 2026-12-24 15:32 裁定：原 2 扩 3
   同认一份 EDGAR 冻结备案、锚段各题分开；accession
   未填，冻结前五题锚段逐题填死、备案只认一份。
5. 身份字段全空、全表零 URL：publisher/doc_title/官方
   URL/域名白名单/译本/版本均未一手核，不预支未核链接。

## 用法（采集获批 + 落架后）

1. 复制为 `gold-identity.jsonl` 再逐题填，模板本体不改、
   不直接改名冒充已登记；填死只在合表实件上做。
2. 先落架（shelf-manifest 验收 PASS）后登记身份，URL/
   域名一手核；跨多文主/辅分标，不许采后升辅文。
   comparable_ok 15 题落架状态须复核现况（12-19 基线
   不作今日实况），missing_corpus 75 题先补语料落架。
3. 补不齐的题不进 top1 分母、单独报，不拿已填子集冒充
   100 题口径。
4. 全表 90 行填死 + EXA-ID-ALIGN-FREEZE 冻结清单七项
   全勾 + sha256 登记 + 主席签字，才算冻结；缺一不采。

## 诚实边界

- 空表骨架：已登记 0/90，comparable_ok 是 2026-12-19
  基线分类、非今日语料实况，引用须带日期口径。
- 钥匙批（保留域）+ gw 器官登记 + 额度核 + 口径冻结
  四步齐才开采，本件不授权采集。
- 自测：`python3 -m unittest test_gold_identity_100_template`
  及与既有五套合跑实数见交付回报。
