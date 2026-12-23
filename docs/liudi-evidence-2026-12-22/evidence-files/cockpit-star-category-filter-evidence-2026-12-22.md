# S6真功能证据：驾驶舱指线星图分类筛选（2026-12-22）

待指挥官验收，不自销账。本地样机未部署，productionReady=false。

## 补的缺口
星图搜索只能关键词搜，2878星（驾驶舱索引2834+外部登记44）无分类入口，
想只看军师/ERP/备份类要靠猜词。本件加分类筛选：分类钮带真计数、多选并集、
分类×关键词叠加、分页、结果带 #star=/#kb= 直达链接。

## 实算（真索引+真登记册实跑）
- 合并宇宙 2878 星；分类计数：军师363 / ERP630 / 通话预留580 / 采集6 /
  语义13 / 备份27 / 驾驶舱179 / 其他1080，计数和=总数，未知分类折叠0。
- 备份27含外部登记26；采集6=索引1+外部5；语义13全外部。
- 未知分类如实归 other；封存星摘录恒 null；越界页钳末页。

## 实物（驾驶舱 files/）
- 核心 cockpit-star-category-filter-core.mjs 3055B sha256 a473653e
- 界面节 cockpit-star-category-filter-section.html 3291B sha fc4d451f，已追加进驾驶舱1处，
  分类钮+关键词+分页真按钮，localStorage 记已选分类；索引 fetch 失败明示不假装有数据
- 验证 verify-cockpit-star-category-filter.mjs 2491B sha 0232daab：实跑三遍均 14 pass / 0 fail
- 回归指线直达知识库 verify 见交付报告
- 守卫 chair-pre-append-guard pass exit0；深查驾驶舱 5108358B（并行增长，报告时重数）、
  本节1处、重复元素id 0、坏锚点0。改前快照 /tmp/s6-catfilter-bak/

## 边界
productionReady=false、selfClosed=false；file:// 打开 fetch 被挡时明示需本地服务；
截图未做（装机须批准）。

待指挥官裁：分类口径（八类/标签）确认、other 1080星细分与否、与搜索节合并路线。
