# 客服审计落账本样机（本地未部署）

承接 batch6/service-triage 待补「审计落账本」：分诊/初核/标记/回复/升级/终裁/申诉
每步 append-only 落 JSONL，哈希链（prev_hash→entry_hash）防篡改，幂等键防重写。
三权分立落账面：`human_final`（钱/处罚终裁）actor 必须 `human:*`，AI 落账直接拒。
隐私：正文不入账，只存脱敏摘要的 summary_hash；evidence 只放路由表版本等指针。

跑：`python3 -m unittest -v`；`python3 service_audit.py`（临时账本演示三步+校验）。
判定：样机过；待补——接分诊入口自动落账、账本迁 GitHub/D1 前先算读写预算、保留期属保留域未定。
