# 语义入层三：波 A 四类复核 + manifest 模板 + 采集执行单（2026-12-20 12:09 CST）

承 batch51《语义入层一》样机（manifest 闸 + semantic5 管线）与
batch52《语义入层二》九类登记表 + 首批分波。本件推进波 A
（cn-tax / us-labor / cn-court / us-housing）到「采集席照单即可
开工」：四类今日复核、manifest 机器可读模板、采集六步与验收。
未采原文存货架、未入层、真卡仍 0，不冒充语料已补齐；数字逐项
带来源层级，无标签不报。未部署未接生产总线。

## 一、本席一手复核（2026-12-20 12:09 CST）

- 入层一样机复跑：`batch51/semantic-ingest1` unittest **12/12 过**
  （本席实跑，0.002s），闸面承 batch52 结论无漂移。
- 波 A 四类官方页今日当场打开复核（浏览器文本抓取，一手）：
  - **cn-tax 活**：国家税务总局《个人所得税法》全文 173 行，
    2018 年第七次修正坐标、第一条 183 天、第三条 3%–45% 与
    batch44 记录对平。抓取副本时刻 2026-12-20 03:57 UTC（页面
    自报），非实时直连，采集时须以当场原文为准。
  - **us-labor 活**：DOL Minimum Wage 说明页 69 行，联邦最低
    工资 $7.25、青年 $4.25、FLSA 出处与 batch44 对平；页内
    明链 29 USC 206 法规原文——说明面与法规原文分卡口径不变，
    本卡 doc_kind=guidance，不借链冒充 statute。
  - **us-housing 活**：HUD HCV 说明页 427 行，约 2,000 个 PHA、
    自付通常 30%/最高 40%、找房期 60–120 天与 batch46 对平；
    doc_kind=guidance，与 24 CFR Part 982 分卡口径不变。
  - **cn-court 本轮抓取失败**：最高法公报深链本轮文本抓取报错
    （无 HTTP 状态，不证明源站失效，承 batch46 已核 276 行
    《人民法院组织法》全文）。波 A 采集时该类须先探活：活则
    照单采，仍失败则记偏差、其余三类先行，不拿转载充公报源。
- 本地货架实查承 batch52：`semantic-corpus-2026-12-20/
  manifest.jsonl` 仍 5 条全 mention-only（本席读原文核对），
  **真卡仍 0**，波 A 原文一篇未存货架。

## 二、波 A manifest 模板（机器可读，未知字段采集时实填）

已知字段照 batch52 登记表填死；`sha256 / shelf_pointer /
checked_date / user_lang / category` 五项留 `null`，采集存货架
时实算实填，预填假值过不了入层一 sha 闸。category 待十七类
正本对齐（cat01–17 占位，不编类名）。

```json
[
 {"class_id":"cn-tax","doc_kind":"statute","country":"CN","original_lang":"zh",
  "url":"https://www.chinatax.gov.cn/chinatax/n810219/n810744/n3752930/n3752974/c3970366/content.html",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"us-labor","doc_kind":"guidance","country":"US","original_lang":"en",
  "url":"https://www.dol.gov/general/topic/wages/minimumwage",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"cn-court","doc_kind":"statute","country":"CN","original_lang":"zh",
  "url":"http://gongbao.court.gov.cn/Details/9cb05785bb151f791c1634ed0d1b0b.html",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null},
 {"class_id":"us-housing","doc_kind":"guidance","country":"US","original_lang":"en",
  "url":"https://www.hud.gov/page/538",
  "user_lang":null,"checked_date":null,"sha256":null,"shelf_pointer":null,"category":null}
]
```

货架命名建议（待指挥官定版，不擅自定落点）：
`shelf/semantic/<class_id>/<checked_date>-<sha256前12>.txt`——
类目、日期、哈希三坐标进名，同类新版不覆盖旧版，shelf_pointer
即此相对路径；落点（GitHub 货架 vs 本地目录）定版后波 A 开工。

## 三、采集执行单六步（采集席照单施工，逐类隔离）

1. **探活**：当场打开登记 URL，核标题/关键坐标与登记表对平
   （cn-tax 2018 修正、us-labor $7.25、cn-court 2019-01-01
   施行、us-housing 30%/40%）；对不上停该类报偏差，不换源。
2. **采存**：整篇原文存货架（正文面，不含导航/页脚噪声的
   取舍须在 manifest 旁注登记口径，四类同口径）；说明面两类
   不顺链采法规原文混卡。
3. **实算**：对货架文本实算 sha256 填 manifest，checked_date
   填采集日，shelf_pointer 填货架相对路径，user_lang 登记时
   定（与 original_lang 分开，不推断）。
4. **过闸**：`validate_manifest` 五字段 + sha 全等 + 域名/
   doc_kind 对账；mention-only 与 <200 字拒（闸面已实证）。
5. **入层**：`ingest_many` 逐条隔离，目录卡指针 only
   （excerpt ≤120 字 + 哈希 + shelf_pointer，全文留货架）；
   入层判定默认待补，判过须双路对照证据哈希（官方≠真）。
6. **对账回报**：入层类数/真卡数/待补类逐项报，拒答组
   Q021–Q024 复跑须仍 0 结果（承 batch52 污染检查口径）；
   一类失败不阻塞其余类，失败类记偏差不销账。

## 四、long-en 口径建议（呈指挥官裁，裁前拒入）

batch49 实核：FAR 52.212-4 现行生效条款，违约终止与
consequential damages 限制两义俱全，原词 `material breach`
0 命中。建议**接受语义等价登记**，理由：盲测测的是语义
检索与拒答，不是原词匹配；等价登记时 manifest 旁注
「原词未齐、等价条款 (m)/(p)」保诚实面。指挥官不批则维持
原词续找，波 A/B 其余 8 类不等待。裁定须真人 + 证据哈希
（入层一闸面已实证 AI 裁定拒）。

## 五、验收闸（波 A 同 batch52 口径，不过不销账）

1. 货架原文在位，manifest sha256 与货架文本实算全等。
2. 目录卡指针 only，全文不入脑（承「大脑调度不储存」）。
3. 三坐标分开登记不推断；判过须双路证据哈希。
4. 覆盖对账出数：波 A 齐 = 真卡 4、已核入层 4/9；9 类不齐
   盲测就绪判待补、不出分数，旧基线 ok15/待补17 只作对照
   （转述层，承 batch44）。
5. D1 化前算读写预算：假设每卡 1 行目录 + 1 行审计（假设
   标签，非实测），4 卡量级对处置一档（读 3.5M/写 70k，
   承 batch27 预算表）占比可忽略；D1 化施工前按真表实测。

## 六、卡点与待裁（只报偏差）

- cn-court 深链本轮抓取失败，采集时先探活（见一）。
- 货架落点与命名定版——指挥官裁，定版后波 A 开工。
- long-en 等价口径——指挥官裁（建议见四），裁前拒入。
- 波 B 四类定版项承 batch52：cn-health 双卡、us-sec 节选、
  eu-trade 合并版、long-cn 切段页码，未动。
- 十七类正本未对齐，category 占位；真嵌入/nemotron 重排经
  gw 总线未接，盲测复跑在 9 类齐后同口径 diff。

判定：**待补**——波 A 三类今日复核活、一类抓取失败待探活，
manifest 模板与采集六步备齐，入层一闸面复跑 12/12 过；
原文采集 0、真卡 0、盲测真数未出。未部署未接生产总线。
