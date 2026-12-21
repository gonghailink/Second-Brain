# S6 真功能证据：驾驶舱文件台（2026-12-22，待指挥官验收，不自销账）

本地样机，未部署、不读真文件系统、不上传。

## 真功能
- 逐行录入「路径,字节,修改日期YYYY-MM-DD」（中文逗号容错、#注释行跳过）。
- 统计：总字节/人话容量、逐扩展名件数与字节、最大5件及占比、同名重复逐名列路径、陈旧文件（默认≥365天，判定日显式传入）、未来日期逐名标记。
- 拒收：空录入、坏行、坏字节、假日期、路径重复、路径穿越/绝对路径、凭证类文件名（.env/token/密钥等整单拒）。

## 实物
- 核心 cockpit-file-desk-core.mjs 3,351B sha256 `373c828f`
- 界面节 cockpit-file-desk-section.html 2,657B sha `1d39f75b`，已追加进驾驶舱1处，真录入框+判定日+统计按钮+localStorage
- 验证 verify-cockpit-file-desk.mjs 1,712B：实跑三遍均 20 pass / 0 fail
- 守卫 chair-pre-append-guard pass exit0；深查驾驶舱 5,193,984B（并行增长，报告时重数）、本节1处、重复元素id 0、坏锚点0；改前快照 /tmp/s6-filedisk-bak/

## 边界
productionReady=false、ruling=null、executed=false；截图未做（装机须批准）。

待指挥官裁：陈旧阈值365天口径、与真文件系统/网盘接线方式、重复同名处置口径。
