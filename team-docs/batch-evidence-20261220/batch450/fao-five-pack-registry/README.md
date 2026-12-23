# FAO五包注册表对齐

判定：**对齐稿过 / 注册表正本合并待主会话**（本件不直接改batch265正本，防并行漂移）。

五包核心落架合计 **16,842行**，全包扫描 **23,032,629行**；逐包manifest行数与货架gzip复算、sha256逐件对平（audit脚本实跑）。

| id | 包 | 频率/SLA | 落架行 | 扫描行 | 年份 |
|---|---|---|---:|---:|---|
| fao-production | FAOSTAT 生产 bulk | annual/400d | 3,090 | 4,209,110 | 2015–2024 |
| fao-trade | FAOSTAT 贸易 bulk | annual/400d | 4,273 | 17,143,873 | 2015–2024 |
| fao-producer-price | FAOSTAT 生产者价格 bulk | annual/400d | 1,608 | 1,319,583 | 2015–2025 |
| fao-cpi | FAOSTAT CPI bulk | monthly/45d | 6,624 | 266,292 | 2015–2026 |
| fao-deflator | FAOSTAT 平减 bulk | annual/400d | 1,247 | 93,771 | 2015–2025 |

父级`fao`修正：入口由已死fenixservices API（HTTP521）改为bulks-faostat五包zip；dataset由「产量/贸易/粮价指数」扩为五包；FFPI冻结csv禁作现行单列gap，不冒充已恢复。
子源5个新增，注册表计数69→74源、边13→17（usda→fao-production、un-comtrade→fao-trade、价格→CPI、CPI→平减，后两边同机构分工禁混）。
口径：生产/贸易/价格/CPI/平减五面分标；SLC/USD、median/weighted、食品/综合、田头/消费者/FFPI禁混；源站Last-Modified未来标期不作新鲜度。
待补：主会话合并patch入注册表正本并回归；FFPI现行入口；全量扩采预算；目录卡待embedding；观势真接线。未部署。
