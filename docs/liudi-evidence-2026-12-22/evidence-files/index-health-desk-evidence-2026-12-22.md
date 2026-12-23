# 语义索引健康台证据 2026-12-22（S2，待指挥官验收，不自销账）

## 真功能
- 索引快照登记校验：index_id/kind(bm25/semantic/hybrid)/built_at/corpus_hash(64位hex)/doc_ids；semantic/hybrid 必带 vector_dim>0 与 model，bm25 带维度拒；自报 healthy/health_ok、密封/身份/凭证/个人原始字段嵌套也整条拒。
- 对语料实查推导健康（不信自报）：覆盖率、缺失/孤儿/索引重复/语料重复逐名、空摘录、重复摘录组、语料哈希对版、年龄与新鲜度（warn≥7天/alarm≥30天提案口径、未来 built_at 标记）。
- 向量实查：维度不符、非有限数、零向量、向量不在索引内逐名列。
- CLI `status` / `check <snapshot.json> <corpus.json>`。

## 现状真数
- 种子官方补充语料 11 篇，种子语料哈希 `31c0bd9d…`（全值见状态件）。
- 样机目录持久化索引文件（.npz/.npy/.onnx/.faiss）**0 件**，`index_built=false`，覆盖率 **null** 不垫数；真索引建成后登记快照再实查。
- 盲评 0/64、阈值 0.40 未动、winner=null、密封键未开。

## 实物
- 本体 `index_health_desk_2026_12_22.py` 5,686B sha256 `275546d8`
- 验证 `verify-index-health-desk-2026-12-22.py` 3,461B sha256 `08060a4a`：实跑两遍均 23 pass / 0 fail；回归查询日志台 22/0 未破。
- 状态 `index-health-desk-status-2026-12-22.json` 460B sha256 `4c4de788`，本体实跑生成。

## 边界
`productionReady=false`、`ruling=null`，未部署、不揭盲。合成快照只在验证里、不入真账。

## 待指挥官裁
新鲜度阈值 7/30 天定版、真索引建成与快照登记时点/唯一操作人、索引文件落点与格式、向量抽查比例口径。
