# harness2 六弟盲测题包 v1（2026-12-25）

六弟，这包是给你独立出新口语集盲测用的。trial1-10 都是指挥官席同席位出题+改法，疗效方向性成立、定版数不成立；账上每行都欠「六弟新口语集盲测后定版」。这包把出题权交你席，主席席只冻结验收和跑分。

## 你怎么做（四步）
1. 只看 NAV-MAP 格子导航表定 expect，不读 trial1-10 的 queries/results/router 同义表。
2. 照 spec.json 六层各 7 题、自拟 42 题口语题面，写 liudi-queries.json（格式见 queries.template.json）。21 格每格至少 1 题、至多 4 题，触发·日常至多 6 题；C 层每题须是「先X然后Y」复合句，expect 填第一动作格。
3. 跑 `python3 seal_and_score.py seal liudi-queries.json` 冻结，把输出的 sha256+题数发主席。冻结后一字不改，改了整包作废。
4. 主席回执后跑 `python3 seal_and_score.py score liudi-queries.json`（或主席席跑），漏检原样交付，不改题凑分。

## 判定（跑前写死，见 spec.json）
过：>=38/42 且每层 >=5/7 → 定版候选交主席裁。待补：34-37 或任一层 <5/7。不过：<=33。无论过不过，曝光集只作回归，修法另出新盲集。

## 边界
题包不是结果；未冻结出题前不称已盲测。脚本路由是代理测量。price=null、sellable=0、真数未翻，未部署。
