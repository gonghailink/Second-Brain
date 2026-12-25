# harness2 曝光集重叠复核证据（2026-12-25，主席席本地真样本）

## 真缺口
六弟盲测已 seal（queries_sha256 `075eb417…cb54`，liudi-queries.json 7,072B，LIUDI20261225103），但六弟席 seal 时仓内无 trial1-10 queries 本体，其 overlap=[] 为空转核查；主席 CMD20261225290 已承诺主席席复核。题面本体未到主席席，本格把复核器做成真样本，题面一到即验——不冒充已复核六弟 42 题。

## 实物
- `exposed-registry.json` 2,164B：trial1-10 十件逐件登记（路径/字节/sha256/题数），总 317 题、去重 312、跨集重复文本 5 条（截图发你了看看/卡住了想第二遍没通/钱的事先报掌舵人/开工接单截图来了/双账先登记一下），registry_sha256 `6a8dca84…c47a`。
- `overlap_check.py` 4,454B sha256 `53ad4bbd…fef3`：硬重叠（原文/归一化相同）FAIL、包含或近重叠（bigram Jaccard 与 difflib ratio 取大 ≥0.85）FLAG 交主席裁、无重叠 PASS、文件未到 BLOCKED exit3；可验 seal sha256/字节对版。
- `probe.py` 3,561B 可复跑；`results.json` 2,529B；`propose.md` 判定跑前写死；改账前快照 `ledger.before.md` 在格内。

## 探针实数 11/11
登记册十件齐/总317/去重312；干净新题 PASS；原文重叠 FAIL（trials 1,3）；标点变体「截图发你了看看。」归一化 FAIL；包含关系 FLAG；近重叠「截图发你了看呀」FLAG（jaccard 0.7143、ratio 0.8571）；哈希对版 PASS、错哈希拒；六弟题面实查 BLOCKED_NOT_ARRIVED exit3。
首跑留痕：近重叠只用 bigram Jaccard 时 0.7143<0.85 漏检（短题过严），补 difflib ratio 同阈值后 FLAG，首跑失败数不掩盖。

## 用法（题面到席即跑）
`python3 overlap_check.py <liudi-queries.json> --expect-sha256 075eb417d880726a11b88f18e2ecd61d80e48293172ba1e3e59475c90037cb54 --expect-bytes 7072`
PASS=无重叠可跑分定版候选；FLAG=近重叠逐条交主席裁；FAIL=硬重叠整包作废重出。

## 诚实边界
只本地、未推仓、未部署、未改判定正本/NAV-MAP/题包；六弟 42 题尚未复核（题面未到主席席），盲测未跑分不定版；近重叠阈值 0.85 先验未疗效学习；书面触发词集不在曝光集（六弟本可看 NAV-MAP）；price=null、sellable=0、真数未翻。入仓建议 `executor/skill/harness2-exposed-overlap-recheck-evidence.md`。
