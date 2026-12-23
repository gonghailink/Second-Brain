# 语义真数四：long-cn 权威源补齐 + long-en FAR 实核（2026-12-20 12:03 CST）

承 batch44《语义真数一》、batch46《语义真数二》、batch47《语义真数三》（累计已核 7/9 类，long-cn 长文已核但权威源待补、long-en 部分核未达标，真卡 0）。本件只续核余下 2 类，官方页 2026-12-20 04:03 UTC 当场打开；未采原文入层、未跑盲测，不冒充语料已补齐。数字逐项带来源层级，无标签不报。

## 一、本批实核（2 类）

### 1. long-cn（CN / zh）— 权威源已核 ✅（销 batch47 缺口）
- 代表件：《中华人民共和国公司法》，载《全国人民代表大会常务委员会公报》2024 年第一号（总号 368，2024-01-15 出版）
- 权威 URL：http://www.npc.gov.cn/wxzlhgb/c27214/gb2024/202402/P020240202330064224451.pdf （npc.gov.cn 公报 PDF，本席打开全文 15,385 行；公司法自目录页码第 4 页起）
- 版本坐标（公报原文）：主席令第十五号，2023-12-29 第十四届全国人大常委会第七次会议修订通过公布，自 2024-07-01 起施行；沿革 1993 年通过、1999/2004/2013/2018 四次修正、2005 年第一次修订、2023 年第二次修订
- 结构核对（目录原文）：十五章齐，第十二章为公司解散和清算、第十五章附则；第二百三十二条在位（公司因第二百二十九条情形解散的清算义务，本席页内定位命中）；第二百六十六条在位（自 2024-07-01 起施行，页内定位命中）——与 batch47 县级转载的 266 条、解散清算条款逐项对平，转载内容无误但入层改以本公报为准
- 三坐标：辖区 CN、用户语言（登记时定）、原文语言 zh——分开登记不推断
- 状态：**已核权威原文，待入层**——公报 PDF 为整期合订（公司法外含慈善法、粮食安全保障法等），入层须按页码切出公司法段（目录标第 4 页起、说明第 33 页起）整段存货架，manifest 登记 URL/辖区/语言/核对日期/sha256/切段页码，不整期塞入、不以本件摘录充语料

### 2. long-en（US / en）— FAR 长条款实核，语义等价、原词未齐 ⚠️
- 代表件：FAR 52.212-4 Contract Terms and Conditions—Commercial Products and Commercial Services（Nov 2023 版，含 Alternate I Nov 2021）
- 官方 URL：https://www.acquisition.gov/node/31867/printable/pdf （acquisition.gov，本席打开全文 452 行）
- 逐项核对（原文）：
  - 长文形态 ✅：452 行完整合同条款（a)–(u) 段 + Alternate I，远超 batch47 H.R.7404 的 230 行，且为现行生效的联邦采购条款，非 introduced bill
  - 违约终止 ✅（语义面）：(m) Termination for cause——承包商 default、不遵守合同条款、或未能提供履约保证时政府可终止，承包商承担法律上的一切权利救济；不当终止自动转为 convenience 终止。**但原词 `material breach` 全文 0 命中**（本席页内查找实测）
  - 损害限制 ✅（语义面）：(p) Limitation of liability——除明示担保外，承包商不对已验收物品缺陷造成的 consequential damages 负责。**原词 `indirect damages` 未出现**；`indirect` 6 处命中全为 indirect costs（间接成本，Alternate I 计价面），非损害赔偿面
  - 附带核对：(d) 争议适用 41 U.S.C. chapter 71 Contract Disputes；(f) excusable delays 违约责任豁免清单；(l) convenience 终止按已履行比例付款
- 判定分歧点：batch47 达标口径为「material breach + indirect damages 两条款齐备」。FAR 52.212-4 两义俱全（违约终止+后果损害限制）但两原词俱缺——联邦采购法域惯用 default/termination for cause 与 consequential damages 表述，强求原词等于强求商业合同文风。若口径是测长文 grounding 与条款定位能力，本件达标；若口径是原词检索，本件不达标。**请指挥官裁定**：①接受语义等价登记 long-en 已核；②维持原词口径，续找含两原词的官方长文（govinfo/ecfr 本批定向搜索只回法院判决与 CFR 片段，未核到整篇）
- 状态：**部分核（待裁）**——原文存档+sha256+manifest 未做，裁定前不登记为已核、不入层

## 二、9 类累计进度（真数对账）

| 类 | 状态 | 依据 |
|---|---|---|
| cn-tax | 已核原文页，待入层 | batch44（chinatax.gov.cn 个税法 173 行） |
| us-labor | 已核说明页，待入层 | batch44（dol.gov 69 行） |
| cn-court | 已核原文页，待入层 | batch46（gongbao.court.gov.cn 组织法 276 行） |
| us-housing | 已核说明页，待入层 | batch46（hud.gov 427 行） |
| cn-health | 已核原站原文，待入层 | batch47（nhsa.gov.cn PDF 477 行 + gov.cn 公报对照） |
| us-sec | 已核申报索引，待入层 | batch47（accession 0000320193-25-000079） |
| eu-trade | 已核法规原文，待入层 | batch47（CELEX 32013R0952，8,990 行） |
| long-cn | 已核权威原文，待入层 | 本件（npc.gov.cn 公报 2024·1，15,385 行整期，公司法段待切） |
| long-en | 部分核，待指挥官裁口径 | 本件（FAR 52.212-4，452 行，语义等价原词未齐） |

- 已核 **8/9** 类（法规/规章原文 cn-tax、cn-court、cn-health、eu-trade、long-cn；官方说明 us-labor、us-housing；申报索引 us-sec），部分核 1 类（long-en，差一裁定）
- 真卡仍 **0**：8 类已核全部待入层（原文存档+sha256+manifest 五字段未做），盲测重跑仍**不过** semantic4/8 语料门，旧基线 ok15/待补17 只作对照（转述层，承 batch44）
- 原型语料 7 篇、本地候选 5 篇全提及 0 入层、bench fixture 24 不算扩容——三数承 batch44 底账，本批未变
- 十七类正本表未对齐，cat01–17 占位不编类名；拒答组 Q021–Q024 入层后复跑须仍 0 结果

## 三、下一步施工序（真数五起）

1. long-en 口径呈指挥官裁（语义等价 vs 原词）；裁前其余 8 类先行入层不等待。
2. 已核 8 类整篇采原文存货架，manifest 登记 URL/辖区/语言/核对日期/sha256，入 semantic1 目录卡（指针 only，全文不入脑）；说明面与法规原文、OJ 原始版与合并版、主源与对照源、公报整期与切段分卡标注；us-sec 节选范围与期次定版后再采。
3. 9 类齐后 32 题全题复跑对 12-19 基线 diff，拒答组污染检查，semantic4 评估台出 hit/recall/引用覆盖真数，报指挥官验收不自销账。
4. 真嵌入/nemotron 重排经 gw 总线接线（semantic2 打分槽已留），与词法基线同题对照。

判定：**待补**——long-cn 权威源补齐（累计已核 8/9 类），long-en FAR 实核语义等价、原词未齐待裁；原文入层 0、盲测真数未出、十七类未对齐。未部署未接生产总线。
