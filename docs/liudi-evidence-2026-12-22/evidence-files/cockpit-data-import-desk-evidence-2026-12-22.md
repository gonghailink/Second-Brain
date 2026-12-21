# S6 真功能交付证据：驾驶舱数据导入台（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署、不上传、不联网。

## 真功能
- CSV 解析：引号字段/`""`转义/CRLF/BOM 容错，分隔符自动识别（逗号/分号/tab），引号未闭合整单拒绝。
- 预览统计：表头校验（空表头/重复表头点名拒绝）、数据行/可用行/列数、预览前 N 行。
- 逐列统计：类型推断（数字/日期/布尔/文本/空）、缺失数、唯一值数；数字列最小/最大/均值/合计（千分位容错），日期列起止范围。
- 坏数据点名不垫数：列数不齐的坏行逐行登记行号并剔除、空行警告、重复行计数警告、疑似凭证列（password/token/密钥等）警告勿导入值；行列超限（5000 行/64 列）拒绝。
- 界面节：粘贴 CSV + 预览统计按钮，渲染逐列统计表与预览表，localStorage 留痕；渲染转义防注入。

## 实物（驾驶舱 files/）
- 核心 `cockpit-data-import-desk-core.mjs` 5,831B sha256 前缀 `8fec7c0b`
- 界面节 `cockpit-data-import-desk-section.html` 3,024B sha 前缀 `36655c15`，已追加进驾驶舱 1 处
- 验证 `verify-cockpit-data-import-desk.mjs` 3,173B sha 前缀 `f7549147`：实跑三遍均 28 pass / 0 fail（追加后回读复跑仍 28/0）

## 守卫深查
- 追加前 `chair-pre-append-guard.mjs cockpit-data-import-desk` pass exit 0；改前快照 `/tmp/s6-dataimport-bak/`。
- 深查驾驶舱 5,126,143B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。

## 边界照实
`productionReady=false`、`selfClosed=false`、`amount=null`；只做本地预览统计，真导入落库/字段映射定版/大文件分片待指挥官裁；截图未做（装机须批准）。
