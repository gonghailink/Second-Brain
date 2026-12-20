# 观势英文词表 (batch507)

判定：**样机过**。测试 14/14 过（本席实跑），batch418 回归 14/14 不破，凭证扫描 0。

## 缺口与接法
batch418 实体表仅 12 个中文名、batch270 路由英文词稀少，英文问句实体全漏、
多靠零星英文关键词。本件包装层 import batch418 `guanshi_ask_live` 真器官
不重写指标：英文命中转写为中文正名/触发词附到问句后调真器官，原问句保留
`original_question`，命中证据 `english_entities/english_routes` 随答。

## 词表
- 实体别名 90+：国家/地区英文名+ISO3+中文正名、10 个形容词形
  (Russian/Chinese/…)、18 咽喉英文名（Hormuz/Bab el-Mandeb/Bosphorus/
  Cape of Good Hope…承面板链正名）；长别名优先（Taiwan Strait 不双计台湾）。
- 缩写 US/UK/USA/UAE 只认大写原文，防代词 us 误报美国；词边界匹配
  防 indiana→india 类子串误报。
- 路由同义词六组映射既有七指标（external debt/creditor、trade mirror、
  grain stocks、OFAC blacklist、chokepoint、unemployment…），不新造指标；
  debt+sanctions 同现走复合 debt_x_sanctions 单答（触发词避单指标子串）。
- 咽喉实体本身即航道面信号；纯中文问句零污染；无路由诚实拒答；
  未知 tier/免费面泄漏闸承真器官。

## 样例（10 问真跑 sample-output.json）
巴基斯坦外债→debt_concentration、中美镜像→trade_mirror_gap、中国存粮→
food_stock_cover、俄罗斯 OFAC→sanctions_exposure、霍尔木兹→
chokepoint_x_grain、印度失业→population_x_employment、俄罗斯债务+制裁→
debt_x_sanctions 单答；tell us/status 与彩票问无路由待补；中文问不回归。

## 纪律与待补
实体命中只标识别，锚点数据有无由货架决定不冒充已采；全语言纪律原文
证据保留。待补：观势真接线入口改指本件（batch495 链）、更多语种词表
（阿/西/法，承全语言分析）、实体扩至 134 债务国全表、目录卡入台账
（脑嵌入阻断）、生产时点保留域。未部署未接生产总线。
