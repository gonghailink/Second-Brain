# 语义入层六：九卡模板×闸面兼容探针 + 两处真接缝修正规格（2026-12-20 12:18 CST）

承 batch51《语义入层一》样机、batch52 九类登记表与分波、
batch55 波 A 执行单、batch58 cn-court 探活恢复与波 B 两类、
batch61 波 B 余类与九类探活对账闭环。前五层把「已核 8/9」
推进到模板备齐 8 类 9 卡；本件不重复核源，改做开工前最后
一道兼容探针：把 batch55/58/61 三件里的 manifest 模板机器
抽出，逐卡过入层一闸面，查模板与闸面是否真对得上。探出
两处真接缝（cn-health 对照卡域名、long-cn segment 形态），
一并给出修正模板与闸面修法规格。未采原文、未入层、真卡
仍 0；合成探针文本只验闸面，不冒充语料。未部署未接生产
总线。

## 一、本席一手复核（2026-12-20 12:18 CST）

- 入层一样机复跑：`batch51/semantic-ingest1` unittest
  **12/12 过**（本席实跑，0.002s），闸面承前无漂移。
- 本地货架实查：`brain-maintenance/shelf/` 目录不存在
  （本席实查）；`semantic-corpus-2026-12-20/manifest.jsonl`
  仍 5 条全 `candidate-mention-only`（本席逐条读原文核对，
  matched 为 us-housing×3 / cn-tax×1 / us-sec×1），
  **真卡仍 0**，与 batch61 底账一致无漂移。货架落点未裁，
  采集未开工，为实况非故障。
- 模板抽取：batch55/58/61 三件 JSON 块机器解析全过，
  合计 **9 卡 / 8 类**（波 A 四卡 + cn-health 双卡 +
  eu-trade 原始版卡 + us-sec 索引卡 + long-cn 切段卡，
  本席脚本实数），与 batch61「模板备齐 8 类 9 卡」对平。

## 二、兼容探针（合成填充，只验闸面不入层）

探针两段，文本为合成串（标注 synthetic，长度过 200 字闸），
不写货架、不调 ingest 入层，只调 `validate_manifest`：

1. **模板原样（五字段 null）**：9 卡逐卡被闸拒，首因均为
   `manifest missing field: user_lang`（本席实跑）。判定：
   正确——未知字段留 null 的模板不许蒙混过闸，预填假值
   路堵死，承 batch52 口径无漂移。
2. **合成填满五字段**（user_lang/checked_date/sha256 与
   合成文本实算全等/shelf_pointer/category 占位）后逐卡
   再过闸：**7 卡模板兼容**（cn-tax、us-labor、cn-court、
   us-housing、cn-health 主源、eu-trade 原始版、us-sec
   索引，本席实跑），域名/doc_kind/三坐标与登记表逐项
   对得上；**2 卡撞接缝**，见第三节。

## 三、两处真接缝（实证 + 修法）

### 接缝一：cn-health 对照卡被域名闸拒

- 实证：cn-health `cross_check` 卡（gov.cn 国务院公报
  对照源，batch58 双卡分开登记）合成填满后被拒，
  `domain mismatch: www.gov.cn != nhsa.gov.cn`（本席
  实跑）。根子在入层一登记表每类只有一个 `domain`
  （semantic_ingest1.py REGISTRY，cn-health 登记
  nhsa.gov.cn），对照卡的合法第二域名无处登记。
- 这不是模板错：双路对照正是「官方≠真」的证据面，
  对照源与主源同域反而失去对照意义。修法在闸面：
  登记表 `domain` 升为 `domains` 列表，主源域在前、
  对照域在后（cn-health: nhsa.gov.cn + gov.cn），
  闸面验 host 命中任一登记域；`card_role=cross_check`
  的卡须命中对照域、主源卡须命中主源域，防两卡串位
  冒充。修前 cn-health 只能入主源单卡，对照卡挂起，
  判定默认待补不变，不拿单卡冒充双路已齐。

### 接缝二：long-cn segment 形态 + 批量隔离被打穿

- 实证一：long-cn 卡 `segment` 填字符串形态
  （如目录推导坐标串）时闸面抛
  `AttributeError: 'str' object has no attribute 'get'`
  （本席实跑），不是 IngestError——`validate_manifest`
  对 segment 未做类型校验直接 `.get`（semantic_ingest1.py
  segment_required 分支）。
- 实证二：该 AttributeError 不在 `ingest_many` 的捕获
  范围（只捕 IngestError/ValueError），一条坏卡直接
  打穿整批、后续好卡不入（本席实跑：坏 long-cn 在前、
  好 cn-tax 在后，整批崩溃零入层）。「逐条隔离」承诺
  在此形态下不成立。
- 实证三：segment 填字典形态
  `{"page_from":4,"page_to":32}` 后 long-cn 卡模板
  兼容过闸（本席实跑；页码为 batch61 目录推导值，
  探针只验形态，采集时分页复核后定版不变）。
- 修法两件：①模板侧 segment 固定字典形态
  `{page_from, page_to}`，推导坐标只留 `segment_derived`
  旁注（修正模板见第四节）；②闸面侧 segment 非字典
  或缺页码一律抛 IngestError（与缺 segment 同因同报），
  `ingest_many` 隔离恢复。两件都做，只做模板侧则下次
  采集席填错形态仍打穿整批。

## 四、修正模板（两卡，其余七卡承 batch55/58/61 不变）

```json
[
 {"class_id":"cn-health","card_role":"cross_check","doc_kind":"regulation","country":"CN","original_lang":"zh",
  "url":"https://www.gov.cn/gongbao/content/2020/content_5547646.htm",
  "gate_blocked":"registry_single_domain_pending_domains_list_fix",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"long-cn","card_role":"segment","doc_kind":"statute","country":"CN","original_lang":"zh",
  "url":"http://www.npc.gov.cn/wxzlhgb/c27214/gb2024/202402/P020240202330064224451.pdf",
  "segment":{"page_from":null,"page_to":null},
  "segment_derived":"printed_pages_4_32_pending_pdf_pagination_check",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null}
]
```

- cn-health 对照卡 URL 照 batch58 登记不改（不为过闸
  改填主源域冒充对照），`gate_blocked` 旁注登记闸面
  待修，修后删旁注；采集可先行存货架，入层等闸面修。
- long-cn segment 页码留 null 采集分页复核后实填，
  形态先定版为字典，推导值 4–32 只在旁注不预填。

## 五、闸面修法规格（下一代码层照单施工）

1. REGISTRY 每类 `domain` → `domains` 列表；cn-health
   登记 `[nhsa.gov.cn, gov.cn]`，其余八类单元素列表
   承现值不漂移；dims.entity 取主源域不变。
2. 域名闸：host 命中登记列表任一才过；带 `card_role`
   时主源卡（primary/无 role）须命中首域、cross_check
   须命中非首域，串位拒并报因。
3. segment 闸：非字典/缺 page_from/page_to/页码非正
   整数，一律 IngestError，错误文案与缺 segment 一致
   可分辨。
4. 新增测试四项：cn-health 双卡各过其域、主源卡填
   对照域拒、segment 字符串形态抛 IngestError 且
   ingest_many 坏卡隔离好卡照入、segment 字典形态过。
   原 12 项回归不破。
5. 修后重跑本件探针：9 卡合成填满应 9/9 模板兼容，
   原样 null 模板仍 9/9 被拒，才算接缝销账。

## 六、覆盖对账与卡点（只报偏差）

- 覆盖面承 batch61：已核 8/9（long-en 待裁）、模板
  9 卡中 7 卡兼容已实证、2 卡接缝待修（本件新账）、
  原文存货架 0、真卡 0、盲测就绪判**待补**不出分数，
  旧基线 ok15/待补17 只作对照（转述层，承 batch44）。
- 货架落点 A/B、long-en 等价口径两裁未下（承
  batch58/55 建议不变）；eu-trade 合并版深链、us-sec
  主文件节选定版未动；十七类 category 占位不编类名。
- 本件新增待办一件：闸面两修（domains 列表 + segment
  类型闸）入下一代码层，与货架裁定互不等待——闸面修
  不依赖采集，裁前可先修先验。

判定：**待补**——九卡模板抽取对平、原样拒入正确、
合成探针 7 卡兼容实证、两处真接缝实证定位并给出修正
模板与修法规格、入层一闸面复跑 12/12 过；原文采集 0、
真卡 0、盲测真数未出，两裁与闸面两修未落地。
未部署未接生产总线。
