# 语义入层五：波 B 余类复核 + us-sec/long-cn manifest 模板 + 九类探活对账（2026-12-20 12:15 CST）

承 batch51《语义入层一》样机、batch52《语义入层二》九类登记表
与分波、batch55《语义入层三》波 A 执行单、batch58《语义入层四》
cn-court 探活恢复与波 B 两类复核。本件补齐波 B 余下两类
（us-sec / long-cn）当场复核与 manifest 模板，并复核 long-en
原文现状，九类探活面至此对账闭环。未采原文存货架、未入层、
真卡仍 0，不冒充语料已补齐；数字逐项带来源层级，无标签不报。
未部署未接生产总线。

## 一、本席一手复核（2026-12-20 12:15 CST）

- 入层一样机复跑：`batch51/semantic-ingest1` unittest **12/12 过**
  （本席实跑，0.002s），闸面承 batch52/55/58 结论无漂移。
- 本地货架实查：`brain-maintenance/shelf/` 目录不存在（本席
  ls 实查）；`semantic-corpus-2026-12-20/manifest.jsonl` 仍
  5 条全 `candidate-mention-only`（本席读原文核对，matched
  为 us-housing×3 / cn-tax×1 / us-sec×1），**真卡仍 0**，
  已核 8 类原文一篇未存货架——货架落点未裁，采集未开工，
  与 batch58 底账一致无漂移。
- **us-sec 复核活（波 B）**：EDGAR 索引页
  `https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.htm`
  当场打开，全文 **48 行**（浏览器文本抓取，一手，副本时刻
  2026-12-20 04:01 UTC），accession 0000320193-25-000079、
  Filing Date 2025-10-31、Period of Report 2025-09-27、
  Documents 91，主文件 10-K `aapl-20250927.htm` 大小
  1,520,208 字节，complete submission text 9,392,337 字节，
  与 batch47 记录对平。口径不变：索引卡与主文件分卡，
  节选范围定版前不整包采入（主文件 1.5MB 级、整包 9.4MB 级，
  量级为索引页自报字节数）。
- **long-cn 复核活（波 B）**：npc.gov.cn《全国人大常委会公报》
  2024 年第一号 PDF 当场打开，全文 **15,385 行**（一手，
  副本时刻 2026-12-19 11:37 UTC），目录页实证切段坐标：
  主席令第十五号与《中华人民共和国公司法》起于公报印刷页
  **第 4 页**，下一篇《关于〈公司法（修订草案）〉的说明》
  起于**第 33 页**——公司法段为印刷页 **4–32 页**（目录
  页码推导，采集时须以 PDF 实际分页复核后填 segment，
  推导值不直接当实测填）。正文实证：主席令第十五号
  2023-12-29 修订通过、2024-07-01 施行，公司法十五章
  目录齐（含第十二章公司解散和清算），与 batch49 对平。
- **long-en 原文复核活（仍待裁）**：acquisition.gov
  FAR 52.212-4 printable 页当场打开，全文 **452 行**（一手，
  副本时刻 2026-12-20 04:03 UTC），条款版本 Nov 2023，
  (m) Termination for cause 与 (p) Limitation of liability
  （consequential damages 限制）两义俱全，与 batch49 对平；
  原词 `material breach` 本轮可见段（0–202 行）未见，
  全文原词计数承 batch49「0 命中」转述层，本件不重复冒充
  全文实测。裁前拒入不变。

## 二、波 B 余类 manifest 模板（机器可读，未知字段采集时实填）

已知字段照 batch52 登记表填死；`sha256 / shelf_pointer /
checked_date / user_lang / category` 五项留 `null` 采集时
实填，预填假值过不了入层一 sha 闸。us-sec 双卡以
`card_role` 区分索引/主文件（本层登记字段，闸面不校验，
采集席不得据此省卡）；long-cn `segment` 为目录推导值，
采集复核实际分页后才可定版填入，未复核前留 `null` 并在
旁注登记推导坐标。

```json
[
 {"class_id":"us-sec","card_role":"filing_index","doc_kind":"filing_index","country":"US","original_lang":"en",
  "url":"https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.htm",
  "accession":"0000320193-25-000079","period_of_report":"2025-09-27",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"long-cn","card_role":"segment","doc_kind":"statute","country":"CN","original_lang":"zh",
  "url":"http://www.npc.gov.cn/wxzlhgb/c27214/gb2024/202402/P020240202330064224451.pdf",
  "segment":null,"segment_derived":"printed_pages_4_32_pending_pdf_pagination_check",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null}
]
```

us-sec 主文件卡不在本模板预填：主文件深链与节选范围
（Item 切分口径）定版后另出模板，不拿索引页冒充主文件、
不整包塞入。eu-trade 合并版卡承 batch58 未动：合并版
深链定版后另出，不拿 OJ 原始版冒充现行合并版。
long-en 模板不预出：等价口径裁定（真人 + 证据哈希）后
才登记，裁前拒入（闸面已实证 AI 裁定拒）。

## 三、九类探活对账（入层前置面闭环）

| 类 | 波 | 探活 | 模板 | 入层前置余项 |
|---|---|---|---|---|
| cn-tax | A | 活（batch55） | 备（batch55） | 货架落点裁 |
| us-labor | A | 活（batch55） | 备（batch55） | 货架落点裁 |
| cn-court | A | 活（batch58 恢复） | 备（batch55） | 货架落点裁 |
| us-housing | A | 活（batch55） | 备（batch55） | 货架落点裁 |
| cn-health | B | 主源 batch47 + 对照源活（batch58） | 双卡备（batch58） | 货架落点裁 |
| eu-trade | B | OJ 原始版活（batch58） | 原始版备（batch58） | 合并版深链定版 |
| us-sec | B | 索引活（本件） | 索引卡备（本件） | 主文件节选定版 |
| long-cn | B | 公报活（本件） | 切段卡备（本件） | segment 分页复核 |
| long-en | 挂起 | 原文活（本件） | 不预出 | 等价口径裁 |

- 已核 8/9（long-en 待裁）、探活过 8/9 + long-en 原文活
  待裁、manifest 模板备齐 8 类 9 卡（波 A 四卡 + cn-health
  双卡 + eu-trade 原始版卡 + us-sec 索引卡 + long-cn 切段
  卡，逐件见 batch55/58 与本件第二节）、原文存货架 0、
  真卡 0、盲测就绪判**待补**不出分数，旧基线 ok15/待补17
  只作对照（转述层，承 batch44）。
- 开工条件收敛为三裁两定版：货架落点 A/B（batch58 建议 A
  本地先行）、long-en 等价（batch55 建议接受等价登记 +
  旁注原词未齐）、eu-trade 合并版深链与 us-sec 节选定版、
  long-cn segment 分页复核（采集席动作，非裁定）。
  货架落点一裁下，波 A 四类 + cn-health 双卡当日可采出
  真卡 6（四类 + 双卡，量级判断非实测），验收照 batch52
  五闸 + 拒答组 Q021–Q024 复跑 0 结果。

## 四、验收闸（承 batch52 五闸，不过不销账）

1. 货架原文在位，manifest sha256 与货架文本实算全等；
   mention-only 与 <200 字拒（闸面已实证）。
2. 目录卡指针 only（excerpt ≤120 字 + 哈希 + shelf_pointer），
   全文不入脑（承「大脑调度不储存」）；us-sec 主文件与
   long-cn 整期公报不整包入层，切段/节选后指针登记。
3. 三坐标分开登记不推断；官方≠真，判定默认待补，判过须
   双路对照证据哈希；十七类 category 占位不编类名。
4. 覆盖对账出数：入层类数/真卡数/待补类逐项报；9 类不齐
   盲测判待补不出分数；拒答组 Q021–Q024 复跑须仍 0 结果。
5. D1 化前算读写预算承 batch52 假设口径（假设标签，非
   实测），本件不新增数字；D1 化施工前按真表实测再报。

## 五、卡点与待裁（只报偏差）

- 货架落点 A/B——指挥官一字裁（建议 A，batch58），裁前
  不采集，shelf 目录不存在为实况非故障。
- long-en 等价口径——指挥官裁（建议承 batch55），裁前
  拒入，其余 8 类不等待。
- eu-trade 合并版深链、us-sec 主文件节选范围与期次定版
  未动；long-cn segment 4–32 页为目录推导，采集时分页
  复核后定版，不冒充实测。
- 十七类正本未对齐 category 占位；真嵌入/nemotron 重排
  经 gw 总线未接，盲测复跑在 9 类齐后同口径 diff。

判定：**待补**——us-sec 索引与 long-cn 公报复核活、
long-en 原文复核活仍待裁、波 B 余类 manifest 模板备齐、
九类探活对账闭环、入层一闸面复跑 12/12 过；原文采集 0、
真卡 0、盲测真数未出，货架落点与 long-en 两裁未下。
未部署未接生产总线。
