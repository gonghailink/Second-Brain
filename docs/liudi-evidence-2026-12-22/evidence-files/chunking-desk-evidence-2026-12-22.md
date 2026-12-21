# 语义分块台真功能证据 (S2, 2026-12-22, 待指挥官验收不自销账)

## 真功能
- 分块: 句子感知切分 (中英句末标点/换行, 小数点不切), 按 max_chars 打包,
  overlap 句界回退重叠; 单句超长硬切标记 hard_split; 每块 doc_id/序号/
  字符偏移/字数/sha256 前12, 偏移可回构原文。
- 审计: 覆盖率 (重叠不重复计)、块长分布、超长块、过短块 (<10字提案)、
  重复块哈希、硬切数; 不信自报 chunked_ok。
- 硬闸: winner/sealed_key/identity/凭证/个人原始/chunked_ok 嵌套整条拒;
  空文本、overlap>=max_chars、max_chars<20/布尔拒。
- CLI: status | chunk <docs.json> [max_chars] [overlap]。
- 参数提案口径待定版: max_chars=120, overlap=20, min_chars=10。

## 现状真数 (种子官方补充语料实跑)
- 11 篇 -> 18 块; 块长 min22/max120/avg73.3; 最低覆盖率 1.0;
  过短 0, 重复哈希 0, 超长 0; 硬切 4 (长摘录无句界处硬切, 如实标记)。
- 盲评 0/64, 阈值 0.40 未动, winner=null, 密封键未开。

## 实物
- chunking_desk_2026_12_22.py 6,810B sha256 ed440b86
- verify-chunking-desk-2026-12-22.py 3,347B sha256 5280604c
- chunking-desk-status-2026-12-22.json 2,042B sha256 3224dd0b (本体实跑生成)

## 验证
- verify 两遍 + 记账后回读复跑均 28 pass / 0 fail (中英分块/覆盖/偏移回构/
  硬切/重叠前进/重复/过短/空表 null/拒收7类/真现状/CLI)。
  首跑英文句号漏切 1 败, 当场修核心复跑全绿, 如实登记。
- 回归索引健康台 23/0 未破。

## 边界
productionReady=false, ruling=null, 未部署, 合成样例不入真账。
待指挥官裁: 分块参数 (120/20/10) 定版、硬切块处置口径、与索引健康台/
语料登记台并轨方式、真语料分块开工时点与唯一操作人。
