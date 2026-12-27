# 语义盲测封题登记 2026-12-27（CMD447 派单，S3 liudi-blind-seal-s3-1227）

- begin ack 2026-12-27 11:07:06、taken 11:07:08 北京时间，真延迟 50.35 秒，latency_unknown=false，开工行 11:07:10。
- 异席拟题：六弟拟题、指挥官答题判分，本席不答不判不调参到封。
- 题量：32 题（≥30）。
- 题目文件：`semantic-blind-seal-questions-20261227.txt` 888B sha256 `2059f52d4c89e37f41822c97b684d6d91bd9cd1f078ed4b971d05a4646df61db`
- 答案封存：`semantic-blind-seal-answers-sealed-20261227.json` 1,324B sha256 `42ab1456ba59169d8d73efa939f458b5c5faf3cc64168034c00742b9351c3eb6`
- 判定线：过 ≥0.80（分母恒 32，缺答/空答计 miss；冻结答卷 sha 后先验封存 sha 再开封，不符作废）。
- 冻结承诺：题面与答案哈希如上，判分前不改题、不调参；embedding DEGRADED 期间跑分只作本地准备明标，不冒充生产语义分。
- 边界：只封题登记，未答题、未判分、未部署、未收费，sellable=0、charging=false、真数 0/118 未翻。不自销账，待指挥官验哈希双路跑判。
