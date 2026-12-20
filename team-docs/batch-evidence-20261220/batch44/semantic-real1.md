# 语义真数一：官方源首批实核 + 真数底账（2026-12-20 11:57 CST）

承 batch10《语义引擎 9 类官方源采集清单》与 semantic-corpus-2026-12-20 盘点。本件只登记一手实核到的真数：官方页当场打开核对、语义八层测试本席复跑；未采原文入层、未跑盲测，不冒充语料已补齐。

## 一、真数底账（来源逐项标注）

| 项 | 真数 | 来源层级 |
|---|---|---|
| 原型语料 | 7 篇样本级 | 12-19 复跑正本（转述层，见 corpus README） |
| 32 题基线 | ok 15 / 待补 17（可答 13 + 拒答 4 保持拒答） | 同上，转述层 |
| 本地候选扫描 | 扫 md 335 篇，命中 5 篇全词面提及（us-housing 3、cn-tax 1、us-sec 1），0 篇可直接入层 | corpus README 本席实跑记录 + manifest.jsonl 5 行在册（一手核文件） |
| bench fixture | 24 篇手写对表句，不算扩容、未合并 | corpus README |
| 待补官方源 | 9 类：cn-court、cn-tax、us-sec、us-labor、us-housing、cn-health、eu-trade、long-cn、long-en | batch10 清单（一手核文件） |
| 语义八层代码 | semantic1–8 共 16 件 .py、130,885B（wc 一手实算，含测试件） | 本席 11:57 实算 |
| 语义八层测试复跑 | **82/82 全过**：semantic1 10/10、semantic2 10/10（函数式逐个实跑）、semantic3 10/10、semantic4 10/10、semantic5 10/10、semantic6 10/10、semantic7 10/10、semantic8 12/12 | 本席 11:57 本机实跑，退出码 0 |

## 二、官方源首批实核（2/9 类，2026-12-20 03:57 UTC 当场打开）

### 1. cn-tax（CN / zh）— 已核到原文页
- 标题：《中华人民共和国个人所得税法_国家税务总局》
- URL：https://www.chinatax.gov.cn/chinatax/n810219/n810744/n3752930/n3752974/c3970366/content.html
- 抓取时点：2026-12-20 03:57 UTC，页面 173 行全文在位（第一条至第二十二条）
- 版本坐标：1980 年通过、2018-08-31 第七次修正（页首沿革原文）
- 可核关键数（原文）：居民个人居住累计满 183 天；综合所得 3%–45% 超额累进；经营所得 5%–35%；利息股息等比例税率 20%；居民综合所得年减除费用 6 万元
- 三坐标：辖区 CN、用户语言（登记时定）、原文语言 zh——分开登记不推断
- 状态：**待入层**——原文 sha256 与 manifest 五字段登记未做，入层前须整篇采存原文+哈希，不以本件摘录充语料

### 2. us-labor（US / en）— 已核到官方说明页
- 标题：Minimum Wage | U.S. Department of Labor
- URL：https://www.dol.gov/general/topic/wages/minimumwage
- 抓取时点：2026-12-20 03:57 UTC，页面 69 行
- 可核关键数（原文）：federal minimum wage $7.25/hour（covered nonexempt）；青年工（20 岁以下、首 90 个连续日历日）不低于 $4.25；州法与联邦法并存取高者；依据 FLSA，Wage and Hour Division 执法
- 三坐标：辖区 US、原文语言 en
- 状态：**待入层**——同上，原文存档+哈希+manifest 登记未做；此页为官方说明非法规原文，入层时 source_kind 标 official 说明面，与 29 USC 206 法规原文分卡不混

## 三、余下 7 类状态（诚实待补）

cn-court、us-sec、us-housing、cn-health、eu-trade、long-cn、long-en：本件未打开核对，深链未登记。batch10 清单只到域名级（court.gov.cn / sec.gov EDGAR / hud.gov / nhsa.gov.cn / eur-lex.europa.eu / gov.cn / congress.gov），采集当日逐类核现行页再采，不预填深链、不编造原文。

## 四、入层与盲测就绪判定

- 语料门（semantic4/8 口径）：真卡不足判待补、不出分数——当前真卡 **0**（2 类已核未入层），盲测重跑**不过就绪门**，旧基线 ok15/待补17 只作对照登记。
- 十七类正本表：未对齐，cat01–17 占位不编类名（承 semantic1/6/8）。
- 拒答组 Q021–Q024：语料入层后复跑须仍 0 结果，污染即停（承 corpus README）。

## 五、下一步施工序（真数二起）

1. cn-tax / us-labor 两类整篇采原文存货架，manifest 登记 URL/辖区/语言/核对日期/sha256，入 semantic1 目录卡（指针 only，全文不入脑）。
2. 余 7 类逐类核官方现行页+深链登记，每类先采 2–3 篇代表件（batch10 口径），long-cn/long-en 整篇不截断。
3. 9 类齐后 32 题全题复跑对 12-19 基线 diff，拒答组污染检查，semantic4 评估台出 hit/recall/引用覆盖真数，报指挥官验收不自销账。
4. 真嵌入/nemotron 重排经 gw 总线接线（semantic2 打分槽已留），与词法基线同题对照。

判定：**待补**——首批 2/9 类官方源实核过、八层测试 82/82 复跑过；原文入层 0、盲测真数未出、十七类未对齐。未部署未接生产总线。
