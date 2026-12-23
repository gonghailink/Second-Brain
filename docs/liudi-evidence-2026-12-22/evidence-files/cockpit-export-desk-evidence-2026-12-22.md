# S6 驾驶舱导出台真功能证据（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署，不上传不外发。

## 做成的功能
- 数据导出 CSV 生成：JSON 数组 → 标准 CSV（RFC4180 引号转义、CRLF 行尾）。
- 列选择与排序（留空=全部列按出现序，缺键补空）、可选 UTF-8 BOM（Excel 中文不乱码）。
- 公式注入防护：以 `= + - @` 开头的文本前置单引号。
- 凭证类列（password/token/api_key/密码/密钥/凭证等）整单拒导出；嵌套值、非有限数、重复列、坏 JSON 全拒不垫数。
- 界面节真按钮：生成预览 / 下载 CSV（Blob）/ 复制到剪贴板，文件名清洗，localStorage 留痕。

## 实物（驾驶舱 files/）
- 核心 `cockpit-export-desk-core.mjs` 3,179B sha256 `78371c5c`
- 界面节 `cockpit-export-desk-section.html` 4,322B sha `bd39a57a`，已追加进驾驶舱 1 处
- 验证 `verify-cockpit-export-desk.mjs`：实跑两遍均 **32 pass / 0 fail**，记账后回读复跑见开关账
- 改前快照 `/tmp/s6-export-bak/`

## 守卫与深查
- 追加前 `chair-pre-append-guard.mjs cockpit-export-desk <节脚本>` pass exit 0
- 深查驾驶舱 5,136,463B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、section 2874/2874 平衡
- 实跑样例：含逗号字段正确加引号，`=危险公式` 输出 `'=危险公式`

## 边界照实
`productionReady=false`、`selfClosed=false`；只在本机生成文本，下载走浏览器 Blob，不接总线不外发；截图未做（装机须批准）。

## 待指挥官裁
导出列口径与各台数据接线方式（工单/星图/登记台一键导出）、大表分片上限、对外导出权限门。
