# 语义入层四：cn-court 探活恢复 + 波 B 两类复核 + 货架落点呈裁（2026-12-20 12:12 CST）

承 batch51《语义入层一》样机、batch52《语义入层二》九类登记表
与分波、batch55《语义入层三》波 A 执行单。本件推进三件实事：
波 A 唯一卡点 cn-court 重新探活、波 B 两类（cn-health 对照源、
eu-trade）当场复核、货架落点呈裁建议收窄到可一字裁。未采原文
存货架、未入层、真卡仍 0，不冒充语料已补齐；数字逐项带来源
层级，无标签不报。未部署未接生产总线。

## 一、本席一手复核（2026-12-20 12:12 CST）

- 入层一样机复跑：`batch51/semantic-ingest1` unittest **12/12 过**
  （本席实跑，0.004s），闸面承 batch52/55 结论无漂移。
- 本地货架实查：`semantic-corpus-2026-12-20/manifest.jsonl`
  仍 5 条全 `candidate-mention-only`（本席读原文核对，条目
  matched_sources 为 us-housing×3 / cn-tax×1 / us-sec×1），
  **真卡仍 0**，已核 8 类原文一篇未存货架。
- **cn-court 探活恢复（波 A 卡点销账）**：batch55 本轮抓取失败
  的最高法公报深链
  `http://gongbao.court.gov.cn/Details/9cb05785bb151f791c1634ed0d1b0b.html`
  本轮当场打开成功，全文 **276 行**（浏览器文本抓取，一手），
  《人民法院组织法》六章五十九条齐，第五十九条「自2019年1月
  1日起施行」与 batch46 记录对平。诚实标注：抓取副本时刻
  2026-11-20 06:26 UTC（页面自报，29 天前副本），非实时直连，
  采集时须以当场原文为准；batch55 失败判定为抓取通道偶发，
  非源站失效。波 A 四类至此全部探活过（cn-tax/us-labor/
  us-housing 承 batch55 今日复核活）。
- **cn-health 对照源复核活（波 B）**：国务院公报
  `https://www.gov.cn/gongbao/content/2020/content_5547646.htm`
  当场打开，全文 **177 行**（一手，副本时刻 2026-12-20
  04:01 UTC），国家医疗保障局令第 1 号、《基本医疗保险用药
  管理暂行办法》六章三十七条齐，第三十七条「自2020年9月1日
  起施行」与 batch47 主源（nhsa.gov.cn PDF 477 行）坐标对平。
  双卡口径不变：主源 nhsa PDF 入层、gov.cn 公报为对照源
  分卡，两卡 sha 各自实算，不合并。
- **eu-trade 复核活（波 B）**：EUR-Lex
  `https://eur-lex.europa.eu/eli/reg/2013/952/oj` 当场打开，
  全文 **8,990 行**（一手，副本时刻 2026-12-20 04:01 UTC），
  Document 32013R0952、OJ L 269 10.10.2013、页首明示
  「In force: This act has been changed. Current consolidated
  version: 12/12/2022」，与 batch47 记录对平。分卡口径：
  OJ 原始版（本页正文）与 12/12/2022 合并版分卡，合并版
  须另采其深链，不拿原始版冒充现行合并版。

## 二、波 B manifest 模板（机器可读，未知字段采集时实填）

已知字段照 batch52 登记表填死；`sha256 / shelf_pointer /
checked_date / user_lang / category` 五项留 `null` 采集时
实填，预填假值过不了入层一 sha 闸。cn-health 双卡以
`card_role` 区分主源/对照源（本层登记字段，入层一闸面不
校验此字段，采集席不得据此省卡）。

```json
[
 {"class_id":"cn-health","card_role":"primary","doc_kind":"regulation","country":"CN","original_lang":"zh",
  "url":"https://www.nhsa.gov.cn/attach/0/bab0c20ab5604f69ab84ae22ab520274.pdf",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"cn-health","card_role":"cross_check","doc_kind":"regulation","country":"CN","original_lang":"zh",
  "url":"https://www.gov.cn/gongbao/content/2020/content_5547646.htm",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"eu-trade","card_role":"oj_original","doc_kind":"regulation","country":"EU","original_lang":"en",
  "url":"https://eur-lex.europa.eu/eli/reg/2013/952/oj",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null}
]
```

eu-trade 合并版卡与 us-sec / long-cn 两类定版项承 batch52
未动：合并版深链、us-sec 节选范围与期次、long-cn 切段页码
定版后另出模板，不在本件编造。

## 三、货架落点呈裁（收窄到一字裁，裁前不开工采集）

batch52/55 遗留卡点：货架落点（GitHub 货架 vs 本地目录）与
shelf_pointer 命名待指挥官定版。呈裁建议（指挥官一字裁）：

- **建议 A（本地先行）**：`brain-maintenance/shelf/semantic/
  <class_id>/<checked_date>-<sha256前12>.txt`，manifest 与
  原文同目录登记。理由：波 A 四类小页、量级 KB 级，本地
  先行可当日出真卡 4；GitHub 货架同步作为第二步增量
  （承证据入仓同法镜像 + sha 对账），不阻塞首批入层。
- **备选 B（GitHub 先行）**：直接入 `gonghailink/Second-Brain`
  货架目录再回读入层。理由：四端对齐一步到位；代价：每类
  多一轮推仓回读，首批真卡延后。
- 两案共同纪律不变：目录卡指针 only、全文不入脑、sha 实算
  全等才入、判定默认待补判过须双路证据、十七类 category
  占位不编类名、long-en 裁前拒入（等价建议承 batch55）。

## 四、覆盖对账与验收（承 batch52 五闸，不过不销账）

- 已核 8/9（long-en 待裁）、探活过 6/9（波 A 四类 + 波 B
  cn-health 对照源/eu-trade OJ 原始版，本席一手 + batch55
  一手）、原文存货架 0、真卡 0、盲测就绪判**待补**不出
  分数，旧基线 ok15/待补17 只作对照（转述层，承 batch44）。
- 波 A 开工条件只剩货架落点一裁；裁 A 当日可采四类出真卡 4，
  验收照 batch55 第五节五闸 + 拒答组 Q021–Q024 复跑 0 结果。
- D1 化前算读写预算承 batch52 假设口径（假设标签，非实测），
  本件不新增数字。

## 五、卡点与待裁（只报偏差）

- 货架落点 A/B——指挥官一字裁（建议 A，见三），裁前不采集。
- long-en 等价口径——指挥官裁（建议承 batch55 接受等价
  登记 + manifest 旁注原词未齐），裁前拒入，其余 8 类不等待。
- 波 B 余项：eu-trade 合并版深链、us-sec 节选定版、long-cn
  切段页码，未动；十七类正本未对齐 category 占位。
- 真嵌入/nemotron 重排经 gw 总线未接，盲测复跑在 9 类齐后
  同口径 diff。

判定：**待补**——cn-court 探活恢复波 A 四类全活、波 B 两类
复核活、波 B manifest 模板备齐、入层一闸面复跑 12/12 过；
原文采集 0、真卡 0、盲测真数未出，货架落点与 long-en
两裁未下。未部署未接生产总线。
