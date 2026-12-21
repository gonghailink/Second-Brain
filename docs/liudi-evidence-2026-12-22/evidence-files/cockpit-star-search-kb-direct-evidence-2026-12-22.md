# S6 真功能交付证据 · 指线星图搜索结果直达知识库（2026-12-22，改向停预备循环）

停预备循环、停刷模板，待指挥官验收，不自销账。`productionReady=false`，本地样机未部署。

## 补的缺口
旧搜索节（cockpit-star-search-ui）点击结果只 scrollIntoView 定位本页星；知识库面板（cockpit-star-kb-open）是另一节、只列 3 颗外部星，搜索结果点不开知识库，外部登记册 44 星搜不到。本件把搜索与知识库接成一条直达链。

## 实物（驾驶舱 files/）
- 核心 `cockpit-star-search-kb-direct-core.mjs` 6,371B sha256 `6a8b9c67`：mergeSearchUniverse（驾驶舱索引星+外部登记星合并去重、封存星摘录强制 null）、searchKbDirect（标题精确100/前缀80/包含60/id40/来源路径30，每条命中自带直达计划）、kbDirectPlan（外部星 open-kb-panel 带来源路径/字节/摘录，本页星 locate-cockpit-section，未知星拒绝）、buildKbDirectLink（只拼同页 hash，拒 scheme/协议相对）、resolveKbDirectHash（#star=/#kb= 解析，穿越/绝对/未登记/坏编码拒绝）、renderHitsHtml/renderKbPanelHtml（转义，封存只显标记不露摘录）。
- 界面节 `cockpit-star-search-kb-direct-section.html` 6,542B sha `6ca95be5`：双 fetch 星图索引+外部登记册（任一失败降级、双失败回退 DOM 现扫并明示来源），输入即搜，点结果直达——外部星开知识库面板显标题/分类/来源路径/字节/摘录/直达链接，本页星定位高亮；打开页面带 #star=/#kb= 即直达（hashchange 同步）；localStorage 记上次直达。已追加进驾驶舱 1 处。
- 验证 `verify-cockpit-star-search-kb-direct.mjs` 5,573B sha `18fac413`：接真索引 2,834 星+真登记册 44 星（封存 2）实跑 **41 pass / 0 fail**，追加后回读复跑仍 41/0。含：搜备份/采集/语义命中均有可直达知识库的外部星、外部星源文件在 workspace 真存在实查、封存摘录 null 且面板不露、直达链接往返、穿越/绝对/未登记/坏编码/普通锚点拒绝、恶意标题转义、界面节双 fetch/点击/hash 接线实查。
- 回归：旧搜索 UI 验证 12/0、旧知识库打开验证 9/0 未破。

## 守卫与深查
- 追加前 `chair-pre-append-guard.mjs cockpit-star-search-kb-direct <脚本>` → pass exit 0；改前快照 `/tmp/s6-kbdir-bak/`。
- 追加后深查（chair-cockpit-deep-defect-scan）：驾驶舱 5,061,117B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、section 2845/2845 平衡。

## 边界照实
本地样机未部署；面板显登记册摘录（前 600 字）与来源路径，不内嵌文件全文、不真打开外部文件；索引/登记册与驾驶舱同目录时 fetch 生效，file:// 走 DOM 现扫回退（此时无外部星，来源明示）；截图未做（装机须批准）。

## 待指挥官裁
搜索宇宙口径（索引+登记册合并）确认；面板内嵌全文/真打开文件接线时点；#kb= 直达链接对外口径；索引与登记册随追加自动重建路由。
