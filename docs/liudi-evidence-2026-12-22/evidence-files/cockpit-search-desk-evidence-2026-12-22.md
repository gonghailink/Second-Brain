# 驾驶舱搜索台证据（S6真功能，2026-12-22，待指挥官验收，不自销账）

## 补的缺口
既有搜索三件各管一摊：global-search 是静态 14 条模块目录、chair-section-search 是主席粗子串核查、star-search 管星图。用户在驾驶舱里找某个功能台/章节没有统一入口：2,000+ 节靠猜词翻。本台对真驾驶舱全部 section 做统一检索并直达锚点。

## 真功能
- 索引：解析真驾驶舱 section（门牌/标题/正文，脚本样式剔除），分类由门牌前缀推导（erp/duanshi/cockpit/ai-call/other）。
- 检索：多词空格分开，AND（全词命中）/OR（任一命中）两模式；排名权重提案——标题命中 10/词、门牌 6/词、正文频次 1/次封顶 5、全词命中加成 5；同分按门牌序稳定。
- 结果：标题+分类+分数+锚点直达+命中摘要（高亮）；分页钳末页；空结果明示换说法不垫数。
- 范围筛选：全部/ERP/军师/驾驶舱/通话预留/其他。
- 历史：去重新在前、封顶 20、localStorage 留痕；凭证类查询词（password/token/密钥等）整单拒搜不入历史；空查询/超长/超 8 词/凭证类字段拒。
- 界面节真按钮（搜索/上一页/下一页/回车），页面内实时搜真 DOM（排除本节自身），渲染转义防注入。

## 实算（真驾驶舱实跑，报告时重数）
- 索引 2,077 节（追加本节后）：erp 647 / ai-call 581 / other 438 / duanshi 382 / cockpit 29；正文总字数 409,059。backup/sansuo 台在 comms-methods 不在驾驶舱内，分类计数 0 如实（本台只搜驾驶舱内节）。
- 「工资台」命中 1（erp-payroll-desk，分 11，标题命中排首）；「康波」命中 2；范围 erp 搜「台」79 条全为 erp 类。

## 实物（驾驶舱 files/）
- 核心 cockpit-search-desk-core.mjs 6,841B sha256 `e34fcb6d`（CLI 可直接对真驾驶舱检索）
- 界面节 cockpit-search-desk-section.html 4,559B sha `8f455cc7`，已追加进驾驶舱 1 处
- 验证 verify-cockpit-search-desk.mjs 3,910B sha `187e4825`：实跑两遍均 31 pass / 0 fail（合成排名/AND/OR/范围/分页钳制/拒收/历史/真驾驶舱三查）；回归 chair-section-search 4/0、global-search 27/0 未破

## 守卫深查
- 追加前 chair-pre-append-guard pass exit 0，内联脚本 node --check 过；改前快照 /tmp/s6-searchdesk-bak/。
- 追加后深查一度坏锚点 1：本节 JS 动态 href 字符串被扫描器误认锚点，当场原位改拼法修复（节文件与驾驶舱同步）。
- 复查：驾驶舱 5,206,826B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、section 2894/2894 平衡。

## 边界照实
- 本地样机未部署，`productionReady=false`、`ruling=null`、`selfClosed=false`；只读检索不改驾驶舱；截图未做（装机须批准）。
- 排名权重/分类口径为提案，未定版；界面节内联 JS 为简化镜像（同权重同口径），完整摘要高亮以核心为准。

## 待指挥官裁
- 排名权重（标题10/门牌6/频次封顶5/全词加成5）与分类口径定版；与 global-search 静态目录、星图搜索合并路线；同义词扩展（承 global-search SYN 表）是否并入本台；搜索历史保留期。
