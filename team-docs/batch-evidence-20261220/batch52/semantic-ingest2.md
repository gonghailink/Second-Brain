# 语义入层二：九类 manifest 登记表 + 首批入层分波施工单（2026-12-20 12:06 CST）

承 batch51《语义入层一》样机（manifest 闸 + semantic5 管线串联，合成文本
验证）与 batch44/46/47/49《语义真数一至四》（9 类官方源已核 8/9、
long-en 待裁、真卡 0）。本件把「已核」推进到「可入层」：逐类登记
manifest 已知字段与入层前置条件、首批分波与验收闸。未采原文、未入层、
未跑盲测，不冒充语料已补齐；数字逐项带来源层级，无标签不报。

## 一、本席一手复核（2026-12-20 12:06 CST）

- 入层一样机复跑：`batch51/semantic-ingest1` unittest **12/12 过**
  （本席实跑，0.003s）——manifest 五字段闸、sha 对不上拒、mention-only
  与过短拒、说明面冒充原文拒、long-cn 无切段拒、long-en 未裁拒入、
  判过须双路证据、覆盖诚实待补，闸面可用。
- 本地货架实查：`brain-maintenance/` 下无语义货架原文目录；
  `semantic-corpus-2026-12-20/manifest.jsonl` 仍为 5 条本地候选、
  全 `candidate-mention-only`（本席读原文核对）——与真数四底账一致，
  **真卡仍 0**，已核 8 类原文一篇未存货架。
- 登记表与真数四对账表逐类对平：9 类状态/辖区/原文语言/期望域名/
  doc_kind 无漂移（承 batch51 REGISTRY，本席对照 batch49 表核对）。

## 二、九类 manifest 登记表（已知字段先登记，未知不预填）

入层一 manifest 必备字段：class_id / url / country / original_lang /
user_lang / checked_date / sha256 / shelf_pointer / category / doc_kind
（long-cn 另加 segment 页码）。下表只登记一手实核过的字段；
sha256、shelf_pointer、checked_date 须采集存货架时实算实填，
user_lang 登记时定，category 待十七类正本对齐（cat01–17 占位，
不编类名）——五项一律标「采集时填」，不预填假值。

| 类 | doc_kind | 辖区/原文语言 | 已核 URL（一手实核，深链照录） | 入层前置条件 |
|---|---|---|---|---|
| cn-tax | statute | CN / zh | https://www.chinatax.gov.cn/chinatax/n810219/n810744/n3752930/n3752974/c3970366/content.html | 整篇采存+哈希；2018 第七次修正版坐标登记（batch44） |
| us-labor | guidance | US / en | https://www.dol.gov/general/topic/wages/minimumwage | 说明面分卡，不与 29 USC 206 法规原文混（batch44） |
| cn-court | statute | CN / zh | http://gongbao.court.gov.cn/Details/9cb05785bb151f791c1634ed0d1b0b.html | 整篇采存+哈希；2019-01-01 施行版坐标登记（batch46） |
| us-housing | guidance | US / en | https://www.hud.gov/page/538 | 说明面分卡，不与 24 CFR Part 982 法规原文混（batch46） |
| cn-health | regulation | CN / zh | https://www.nhsa.gov.cn/attach/0/bab0c20ab5604f69ab84ae22ab520274.pdf | 主源入层；gov.cn 公报 https://www.gov.cn/gongbao/content/2020/content_5547646.htm 为对照源分卡（batch47） |
| us-sec | filing_index | US / en | https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.htm | 节选范围（Item 1/1A/7/8 等）与期次定版后采，accession 0000320193-25-000079 登记，不整包塞入（batch47） |
| eu-trade | regulation | EU / en | https://eur-lex.europa.eu/eli/reg/2013/952/oj | CELEX 32013R0952 登记；OJ 原始版与合并版分卡，合并版日期登记（batch47） |
| long-cn | statute | CN / zh | http://www.npc.gov.cn/wxzlhgb/c27214/gb2024/202402/P020240202330064224451.pdf | 整期公报按页切公司法段（目录第 4 页起），manifest 带 segment 页码，不整期塞入（batch49） |
| long-en | contract_terms | US / en | https://www.acquisition.gov/node/31867/printable/pdf | **未裁拒入**：FAR 52.212-4 语义等价/原词未齐，指挥官裁口径后才登记（batch49） |

## 三、首批入层分波（采集席照单施工）

- **波 A（小页 HTML 先行，4 类）**：cn-tax / us-labor / cn-court /
  us-housing。整篇采原文存货架 → 实算 sha256 → manifest 五字段+
  shelf_pointer 实填 → 过入层一 `validate_manifest` → `ingest_many`
  逐条隔离入层。说明面两类（us-labor/us-housing）doc_kind=guidance
  与法规原文分卡，闸面已实证冒充拦截。
- **波 B（大件/须定版，4 类）**：cn-health（主源+对照源两卡）、
  us-sec（节选定版后）、eu-trade（合并版另采对照卡）、long-cn
  （切段后 segment 页码入 manifest）。波 B 每类多一道定版/切段动作，
  不与波 A 混批赶工。
- **long-en 挂起**：裁定前不采不入；其余 8 类先行不等待（承 batch49）。
- 货架落点（GitHub 货架 vs 本地目录）与 shelf_pointer 命名规矩
  待指挥官定版后波 A 开工，本单不擅自定落点。

## 四、验收闸（每波同口径，不过不销账）

1. 货架原文在位，manifest sha256 与货架文本实算全等（闸面已实证
   对不上拒入）；摘录/mention-only 不充语料（<200 字拒，闸面实证）。
2. 目录卡指针 only：excerpt ≤120 字 + 哈希 + shelf_pointer，
   全文不入脑（承「大脑调度不储存」）。
3. 三坐标（辖区/用户语言/原文语言）分开登记不推断；官方≠真，
   入层判定默认待补，判过须双路对照证据哈希（闸面实证）。
4. 覆盖对账出数：入层类数/真卡数/待补类逐项报；9 类不齐
   盲测就绪判待补、不出分数；拒答组 Q021–Q024 入层后复跑须仍
   0 结果（承 batch49 污染检查口径）。
5. D1 化前算读写预算：卡为指针行+审计行，量级估算带假设标签——
   假设每卡 1 行目录+1 行审计、每日全量读一遍，9 卡量级对处置
   一档（读 3.5M/写 70k，承 batch27 预算表）占比可忽略；此为
   假设估算非实测，D1 化施工前按真表结构实测再报。

## 五、卡点与待裁（只报偏差）

- long-en 口径裁定（语义等价 vs 原词）——指挥官裁，裁前拒入。
- us-sec 节选范围与期次、eu-trade 合并版取舍、货架落点——定版后
  波 B/波 A 分别开工。
- 十七类正本表未对齐，category 占位不编类名；32 题盲测旧基线
  ok15/待补17 只作对照（转述层，承 batch44），真数待 9 类齐后
  同口径复跑 diff。
- 真嵌入/nemotron 重排经 gw 总线接线未做（semantic2 打分槽已留），
  与词法基线同题对照在盲测复跑后。

判定：**待补**——入层一闸面复跑 12/12 过、九类 manifest 已知字段
登记齐、首批分波与验收闸备齐；原文采集 0、真卡 0、盲测真数未出。
未部署未接生产总线。
