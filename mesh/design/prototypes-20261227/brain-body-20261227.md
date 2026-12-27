# 大脑本体件（2026-12-27，S1 liudi-brain-body-s1-1227）

判定：照大脑图纸做本体补丁副本实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。不自销账，待主席验收。

## 开关账
- begin ack 2026-12-27 14:29:18、taken 14:29:20 北京时间，延迟 20.32 秒，latency_unknown=false，ledger_start 14:29:22 两行齐；交付行未投不冒充。

## 图纸行与真缺口
- 大脑图纸施工序 1：embedding 恢复与脑写；器官语义检索。仓头 1612b60b。
- 本体亲核：src/lib/ai.ts embedExternalBatch 只按 index 排序回配，未验重复/缺失/越界/非整数 index，也未验 embedding 分量有限。坏行会把向量配错文本静默毒化召回，NaN/Infinity 过截断归一化后污染余弦。这不是契约复述，是本体真缺口。

## 补丁（副本实测，本体未套）
- 补丁 scripts/brain_body.patch：embedExternalBatch 回配前 fail-closed 校验——index 必须为 0..batch-1 的整数排列（重复/越界/非整数抛错），embedding 必须非空且全部分量为有限数（NaN/Infinity/非数抛错）；排序回配与截断归一化不变。
- 单测新增 2 例：重复+越界 index 拒、NaN 分量拒。
- 实测：工作区 scratch 副本 vitest test/unit/embed-external.test.ts 12/12 过 exit0（/tmp 已满，TMPDIR 改工作区后跑通）；本体 git apply --check 过未套入，本体工作树干净。

## 缺口谁动
- 唯一操作人套补丁入本体→embedding 上游恢复后 recall exit0 命中>0 真回读→四篇亲写回读、书办 250 逐件销账才销账；语义异席新封、备份四证照图纸序。掌舵人不用动手，付费/首收/生产切判才停他。

边界：只补丁副本+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
