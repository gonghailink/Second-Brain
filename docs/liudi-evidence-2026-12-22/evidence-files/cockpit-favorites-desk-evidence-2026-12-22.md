# S6 真功能交付证据：驾驶舱收藏台（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署。

## 做成的功能
- 逐行录入「标题,链接[,类型,文件夹,标签(分号分隔),备注]」，类型白名单：星/知识库/页面/工具/数据/外部。
- 链接闸：只许 http/https 或站内 `#star=`/`#kb=` 直达；javascript:/data:/file:/vbscript:/blob: 危险协议、坏站内锚点、带用户名密码的链接整条拒；凭证类字段整条拒，收藏不存凭证值。
- 规范化去重：主机小写、去 hash、根路径尾斜杠归一，同链接重复逐名报告保留首条；合并添加报新增数。
- 操作：置顶切换、删除、移文件夹（不存在逐名报错）；按关键词/文件夹/类型/标签筛选；置顶优先/最近/标题排序；按类型/文件夹/标签统计，站内/站外计数。
- JSON 导出/导入往返对版，导入逐条过同一链接闸与凭证闸、去重。
- 界面节真按钮（生成收藏/搜索/导出JSON）+ localStorage 留痕，已追加进驾驶舱 1 处；界面内为简化镜像，完整口径以核心为准。

## 实物（驾驶舱 files/）
- 核心 `cockpit-favorites-desk-core.mjs` 6,992B sha256 `0d0ea293`
- 界面节 `cockpit-favorites-desk-section.html` 4,586B sha256 `a5caaf02`
- 验证 `verify-cockpit-favorites-desk.mjs` 3,668B sha256 `d8ab5641`：实跑两遍均 18 pass / 0 fail（录入/规范化/去重/合并/危险协议/坏锚点/带凭证链接/凭证字段/未知类型/空录入/置顶/删除移夹/筛选/排序/统计/导入导出往返/导入拒危险/坏文件）
- 守卫：追加前 `chair-pre-append-guard.mjs cockpit-favorites-desk` pass exit 0，内联脚本 `node --check` 过；改前快照 `/tmp/s6-fav-bak/`
- 深查：驾驶舱 5,218,365B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0

## 边界照实
- `productionReady=false`、`selfClosed=false`；未接真账号收藏同步、未部署；截图未做（装机须批准）。
- 与星图置顶（star-bookmark-pins）、最近收藏（favorites-recent）分工：本台管收藏条目本身。

## 待指挥官裁
- 类型/文件夹口径定版、与置顶/最近两件并轨方式、真账号同步接线时点。
