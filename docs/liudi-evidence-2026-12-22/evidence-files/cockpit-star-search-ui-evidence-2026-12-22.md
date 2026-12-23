# S6 真功能交付证据 · 驾驶舱指线星图搜索界面（停刷模板）

- 停刷模板后第一件真功能：不写同意闸，做指线搜索界面。
- 核心 `cockpit-star-search-ui-core.mjs` sha256 前缀 `48347479`：rankSearch（精确100/前缀80/包含60/id40）、escapeHtml、renderResultsHtml、locatePlan（只认索引内 id）。
- 验证 `verify-cockpit-star-search-ui.mjs` sha 前缀 `be822ee5`：接真索引 `chair-star-index-2026-12-22.json`（2767星）实跑 **12 pass / 0 fail**，追加后回读复跑仍 12/0。
- 界面节 `cockpit-star-search-ui-section.html` sha 前缀 `c446b08d`：搜索框+搜索按钮+状态行+结果列表；浏览器先 fetch 星图索引 JSON，失败回退 DOM 现扫 section（来源明示，不假装）；输入即搜/回车搜；点击结果 scrollIntoView 定位+高亮+hash。
- 追加前守卫：`node chair-pre-append-guard.mjs cockpit-star-search-ui <脚本>` → `{"pass":true,"problems":[]}`。
- 追加后自查：驾驶舱 4,951,706B（并行增长，报告时重数），section id 2772/2772 唯一、重复 0、开闭 2777/2777 对平，脚本块 2541 坏块 0；本节 1 处。
- 边界照实：`productionReady=false`，本地样机未部署；索引 JSON 与驾驶舱同目录时 fetch 生效，file:// 打开走 DOM 现扫回退（星数以本页为准）；截图未做（无 Chromium/Playwright，装机须批准）。
- 待指挥官验收，不自销账。后续可裁：索引随追加自动重建、搜索结果分页/分类过滤、指线点击与知识库打开接线。
