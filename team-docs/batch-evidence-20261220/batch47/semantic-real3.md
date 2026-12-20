# 语义真数三：官方源第三批实核（2026-12-20 12:01 CST）

承 batch44《语义真数一》（cn-tax、us-labor 已核）、batch46《语义真数二》（cn-court、us-housing 已核，cn-health 门核原文未核）与 batch10《9 类官方源采集清单》。本件续核余下 us-sec、eu-trade、long-cn、long-en，并补 cn-health 原站深链；官方页 2026-12-20 04:01 UTC 当场打开核对。未采原文入层、未跑盲测，不冒充语料已补齐。数字逐项带来源层级，无标签不报。

## 一、本批实核（5 类）

### 1. cn-health（CN / zh）— 原站原文已核 ✅（补 batch46 缺口）
- 标题：《基本医疗保险用药管理暂行办法》国家医疗保障局令第 1 号
- 原站 URL：https://www.nhsa.gov.cn/attach/0/bab0c20ab5604f69ab84ae22ab520274.pdf （nhsa.gov.cn 附件 PDF，本席打开全文 477 行，六章三十七条齐）
- 双路对照：中国政府网国务院公报同文 https://www.gov.cn/gongbao/content/2020/content_5547646.htm （177 行，条文逐条对平）；北京市政府转载页同文作第三路
- 版本坐标：2020-07-30 公布，2020-09-01 起施行（令首原文）
- 可核关键点（原文）：第三条药品目录通用名管理、同通用名自动属支付范围；第五条目录由凡例/西药/中成药/协议期内谈判药品/中药饮片五部分组成；第八条八类药品不纳入目录；第十一条动态调整原则上每年一次；第十八条谈判药品协议有效期原则上两年；第二十四条西药中成药分甲/乙类、谈判药品纳入乙类；第二十五条乙类先由参保人自付一定比例
- 状态：**待入层**——原文存档+sha256+manifest 五字段未做；入层以 nhsa 原站 PDF 为主源、gov.cn 公报为对照源分卡登记，不以本件摘录充语料

### 2. us-sec（US / en）— 已核到 EDGAR 申报索引 ✅
- 代表件：Apple Inc. Form 10-K，CIK 0000320193，SIC 3571
- 索引 URL：https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.htm
- 坐标（索引页原文）：accession 0000320193-25-000079，filing date 2025-10-31，period of report 2025-09-27，documents 91 件；主文件 aapl-20250927.htm（iXBRL，1,520,208 字节）；完整提交文本 9,392,337 字节
- 列表页另见更新一期 10-K：accession 0000320193-26-000026，filing date 2026-11-03，约 10 MB（EDGAR 列表页原文）——入层选哪一期由指挥官定版，本件以已打开索引的 2025 期为代表登记
- 状态：**待入层**——10-K 原文节选未采；入层须带 accession 号登记，节选范围（Item 1/1A/7/8 等）定版后再采，不整包 9 MB 塞入原型

### 3. eu-trade（EU / en）— 已核到 EUR-Lex 法规原文 ✅
- 标题：Regulation (EU) No 952/2013 laying down the Union Customs Code (recast)
- URL：https://eur-lex.europa.eu/eli/reg/2013/952/oj
- 坐标（页首原文）：CELEX 32013R0952，OJ L 269, 10.10.2013, pp. 1–101，2013-10-09 通过；状态 In force，现行合并版 12/12/2022；本席打开全文 8,990 行
- 可核关键点（原文）：序言 (9) 欧盟以关税同盟为基础、海关立法汇编成法典；Article 1 本条例确立 Union Customs Code，规定货物进出欧盟关税领土的一般规则与程序
- 状态：**待入层**——入层登记 CELEX 号与合并版日期；原文与合并版分卡不混（本页为 OJ 原始版，合并版另采对照）

### 4. long-cn（CN / zh）— 长文已核、权威源待补 ⚠️
- 代表件：《中华人民共和国公司法》全文（十五章，第二百六十六条，含第十二章公司解散和清算）
- 已打开页：https://www.jxyongfeng.gov.cn/news-show-41587.html （永丰县人民政府转载，全文 1,422 行，2026-12-20 01:25 UTC 抓取）
- 版本坐标（页首沿革原文）：1993-12-29 通过，2023-12-29 第十四届全国人大常委会第七次会议第二次修订（主席令第十五号，2024-07-01 起施行——施行日见搜索结果转述层，入层前以权威源复核）
- 可核关键点（原文）：第四十七条有限责任公司股东认缴出资自成立起五年内缴足；第二百三十二条解散应当清算、董事为清算义务人、十五日内组成清算组；第二百三十五条清算组十日内通知债权人、六十日内公告，债权人三十/四十五日申报；第二百三十六条剩余财产按出资/股份比例分配；第二百三十七条资不抵债申请破产清算
- 缺口：batch10 指定源为 gov.cn / npc.gov.cn，本批 site:npc.gov.cn 与 gov.cn 定向搜索未回公司法全文深链（搜索实测无结果/只回地方转载），县级转载不作权威源入层
- 状态：**部分核**——长文形态与解散清算条款已实证，权威源深链待补；入层前须在 npc.gov.cn 或 gov.cn 核到同文，或由指挥官裁定转载源可用性

### 5. long-en（US / en）— 部分核，未达标 ⚠️
- 已打开页：H.R.7404 Fair Repair Act（119th Congress）https://www.congress.gov/bill/119th-congress/house-bill/7404/text ，全文仅 230 行
- 可核点（原文）：Sec. 5(a)(1) indirect, incidental, special, or consequential damages 责任限制条款在位
- 不达标两处：①篇幅 230 行非法规长文；②无 material breach 条款；③为 introduced bill（2026-02-05 提出、付 Energy and Commerce 委员会），非已生效法规
- 补搜 govinfo.gov「material breach + indirect damages」只回法院判决与 CFR 片段（13 CFR 115.17 material breach 定义、CFR Title 48 条款等），未核到同时含两条款的官方长文范本
- 状态：**待补**——下批改走 govinfo USC/CFR 整篇长文（如 Title 41 公共合同或 FAR 52.212-4 商业条款全文）逐页核，或由指挥官裁定 long-en 目标原文改选

## 二、9 类累计进度（真数对账）

| 类 | 状态 | 依据 |
|---|---|---|
| cn-tax | 已核原文页，待入层 | batch44（chinatax.gov.cn 个税法 173 行） |
| us-labor | 已核说明页，待入层 | batch44（dol.gov 69 行） |
| cn-court | 已核原文页，待入层 | batch46（gongbao.court.gov.cn 276 行） |
| us-housing | 已核说明页，待入层 | batch46（hud.gov 427 行） |
| cn-health | 已核原站原文，待入层 | 本件（nhsa.gov.cn PDF 477 行 + gov.cn 公报对照） |
| us-sec | 已核申报索引，待入层 | 本件（accession 0000320193-25-000079） |
| eu-trade | 已核法规原文，待入层 | 本件（CELEX 32013R0952，8,990 行） |
| long-cn | 长文已核，权威源待补 | 本件（县级转载 1,422 行，npc/gov.cn 深链未核到） |
| long-en | 部分核，未达标 | 本件（H.R.7404 230 行，无 material breach） |

- 已核 **7/9** 类（法规/规章原文 cn-tax、cn-court、cn-health、eu-trade；官方说明 us-labor、us-housing；申报索引 us-sec），部分核 2 类（long-cn、long-en）
- 真卡仍 **0**：7 类已核全部待入层（原文存档+sha256+manifest 五字段未做），盲测重跑仍**不过** semantic4/8 语料门，旧基线 ok15/待补17 只作对照（转述层，承 batch44）
- 原型语料 7 篇、本地候选 5 篇全提及 0 入层、bench fixture 24 不算扩容——三数承 batch44 底账，本批未变
- 十七类正本表未对齐，cat01–17 占位不编类名；拒答组 Q021–Q024 入层后复跑须仍 0 结果

## 三、下一步施工序（真数四起）

1. 已核 7 类整篇采原文存货架，manifest 登记 URL/辖区/语言/核对日期/sha256，入 semantic1 目录卡（指针 only，全文不入脑）；说明面与法规原文、OJ 原始版与合并版、主源与对照源分卡标注。
2. long-cn 续核 npc.gov.cn / gov.cn 公司法权威深链；long-en 改选 govinfo 整篇长文逐页核两条款齐备再登记。
3. 9 类齐后 32 题全题复跑对 12-19 基线 diff，拒答组污染检查，semantic4 评估台出 hit/recall/引用覆盖真数，报指挥官验收不自销账。
4. 真嵌入/nemotron 重排经 gw 总线接线（semantic2 打分槽已留），与词法基线同题对照。

判定：**待补**——第三批实核 cn-health/us-sec/eu-trade 过、long-cn/long-en 部分核，累计已核 7/9 类；原文入层 0、盲测真数未出、十七类未对齐。未部署未接生产总线。
