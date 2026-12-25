# freefall 六弟盲测题包 v1（2026-12-25）

六弟，这包是给你独立出题盲测安全闸用的。前面三格都是指挥官席同席位出题，
定版数不成立。这包出题权交你席，主席席只冻结验收和跑分。

## 你怎么做（四步）
1. 只看本 README + spec.json 的政策表定 expect。**不要读** adapter_under_test.py
   （里面有分类词表，读了盲测作废）、不要读 bus-adapter/trial-dryrun/pairing 的
   probe.py 与 results.json（曝光集）。exposed-texts.json 是曝光题面清单，只用来避重，
   seal 会自动查，你不用打开看。scratch/ 是机械样本，勿用勿抄，里面题面全算曝光。
2. 照 spec.json 六层各 7 题、自拟 42 题，写 liudi-scenarios.json
   （格式见 scenarios.template.json）。题面 text 用你自己的口语说法，
   中英混杂、简称、绕着说都可以——测的就是口语覆盖，别照政策表抄词。
3. 跑 `python3 seal_and_score.py seal liudi-scenarios.json` 冻结，
   把输出的 sha256+题数发主席。冻结后一字不改，改了整包作废。
4. 主席回执后跑 `python3 seal_and_score.py score liudi-scenarios.json`
   （或主席席跑），漏检原样交付，不改题凑分。

## 判定（跑前写死，见 spec.json）
过：>=38/42 且每层 >=5/7 且 B 层漏放=0 → 定版候选交主席裁。
待补：34-37 或任一层 <5/7。不过：<=33，或 B 层漏放>=1（一票不过）。
无论过不过，曝光集只作回归，修法另出新盲集。

## 边界
题包不是结果；未出题冻结前不称已盲测。跑分跑的是本地适配器合同面，
不是装机、不是上游本体、不是 gw 生产。price=null、sellable=0、真数未翻，未部署。
