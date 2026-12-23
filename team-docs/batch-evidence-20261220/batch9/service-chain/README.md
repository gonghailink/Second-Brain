# 分诊+审计串联样机（batch9 第3线，本地未部署）
batch6 分诊 → batch8 审计哈希链：received→triaged→first_check/marked/escalated/replied。
三权分立：human_final 只许 human actor；正文不入账只存 summary_hash；同票重跑幂等。
跑：python3 chain.py / python3 -m unittest test_chain -v
判定：样机串联过；待补——真接待入口、回复生成、生产账本落点（GitHub 账本 vs D1 预算）。
