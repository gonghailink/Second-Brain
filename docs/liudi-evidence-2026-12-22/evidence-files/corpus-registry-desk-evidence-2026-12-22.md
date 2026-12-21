# S2 语义语料登记台真功能证据 (2026-12-22)

待指挥官验收, 不自销账。本地样机, 不部署、不揭盲。

## 做成的工具
- 本体 `corpus_registry_desk_2026_12_22.py` 6,827B sha256 `183c2b0d`
  - 文档录入校验: doc_id 格式、必填字段、摘录≥20字、https URL、covers 题号格式;
    重复 doc_id/URL/摘录哈希拒收; 凭证与密封字段 (api_key/token/winner/sealed_key 等) 整条拒。
  - 语言自动分类: 按汉字/拉丁字母比例判 zh(≥0.7)/en(≤0.15)/mixed/other;
    申报语言与检测不一致标记 `lang_mismatch`, 未申报自动填检测值。
  - 统计: 按语言/检测语言/法域/来源等级计数、覆盖题号映射、摘录总字数、带URL数。
  - CLI `status/record/export`: status 生成状态JSON, record 校验后追加台账 jsonl,
    export 出 CSV。种子语料只读导入, 不改种子文件。
- 验证 `verify-corpus-registry-desk-2026-12-22.py` 3,619B sha `84c23d01`:
  实跑两遍均 **29 pass / 0 fail** (真种子统计、语言分类四类、拒收10类、
  临时台账录入/重复拒、导出回读、种子哈希施工前后一致)。
- 真现状 `corpus-registry-desk-status-2026-12-22.json` 2,428B sha `8aff944e`
  (本体实跑生成): 种子11篇, 台账0篇。

## 现状真数
- 种子官方补充语料 11 篇: zh 5 / en 6, 检测语言与申报全一致, 不一致0。
- 法域: china 5 / united-states 5 / european-union 1。
- 覆盖题号13个; 真台账未建, 无假录入入账。
- 盲评 0/64、阈值0.40、`winner=null`、`blind_scored=false` 未碰;
  `productionReady=false, ruling=null, self_closed=false`。

## 待指挥官裁
登记字段口径 (source_grade 分级、covers 必填与否)、语言分类阈值0.7/0.15定版、
新语料录入开工时点与唯一操作人、台账与语料扩容并轨方式。
