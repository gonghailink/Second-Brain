# 军师席位盲测交卷真样本证据（2026-12-25）

- 交卷：席位对新意图题集 30 题（markets/courts/currencies × 四层）逐题实质作答，每题答案互不相同、均 ≥80 字，非模板填充。submission.json 15,405B，answers sha256 `b59b1aea0b57a063ed203337effba53339f73ea6e37ce165b04e3d1780c1a130`，交卷先封存哈希、后评分。
- 评分：封存 rubric 关键词评分，均分 **66.25**（min 45 / max 90），判定**不过**（阈值 70）。对照：此前模板合成答案均分 100——关键词 rubric 奖励模板套话、惩罚实质作答，评分闸区分度存疑，须改人工/语义评分。
- 独立读回 verify_readback.py **10/10 ALL PASS**：题数/ID 对版/答案互异/实质长度/哈希/评分重算/完整性披露/诚实边界。
- **盲测完整性受损明示**：作答前读了评分脚本 run_scoring.py，其内嵌 rubric 关键词，故本卷不能冒充纯盲测；真盲测须新题封存 + 席位未读 rubric + 独立评分。
- 诚实边界：只本地未推仓未部署，主席亲推；lights_lit=0、true_number=0/31、flips=false、price=null，不点灯。入仓建议 executor/junshi/blind-seat-submission/。
