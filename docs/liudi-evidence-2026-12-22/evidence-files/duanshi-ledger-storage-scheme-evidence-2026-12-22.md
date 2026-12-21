# 军师台账落点方案证据（2026-12-22，S1 真功能，停刷模板）

待裁项「台账生产落点与留存」（缺方案补备序 queue2）只备方案不代裁，不部署、不落生产、不自销账，待指挥官验收。

## 实物（驾驶舱 files/）
- 核心 `duanshi-ledger-storage-scheme-core.mjs` 5,560B sha256 `9debff97`
- 方案件 `duanshi-ledger-storage-scheme-2026-12-22.json` 4,452B sha `447e0262`（核心实跑生成，拟产件名与补备序登记一致）
- 验证 `verify-duanshi-ledger-storage-scheme.mjs` 3,032B sha `a967eeba`：实跑 **12 pass / 0 fail**，追加后回读复跑仍 12/0
- 界面节 `duanshi-ledger-storage-scheme-section.html` 1,334B sha `1ff09086` 已追加进驾驶舱 1 处，真按钮+localStorage
- 前置输入实查存在：到期窗口方案件、修正提案方案件（verify 内断言）

## 方案要点
- 落点三选项：gw 总线写入+D1 索引+R2 小热正文／GitHub 私仓低频加密快照底账+D1 索引／本地样机影子期现状；全走 gw 总线，不新造平行通道，机器台账不进大脑文章。
- 留存三档：索引/哈希永久，正文严 10 年／现行 5 年／宽 3 年，转归档只读；删除永不自动，须裁定信 id+双人批准+墓碑留存，legalHold 挡删。
- 回链字段：登记 10 字段含 prevHash/entryHash 哈希链；到期对账、修正提案以 ledgerId 回链只追加不改原登记，修正带 supersedes。
- 合成容量估算（明标合成假设 4KB/条）：年 1 万条现行档正文约 204.8MB、严档 409.6MB、宽档 122.9MB；非实测。
- 配额/成本占位 `amount=null` 报 James；落生产闸：指挥官裁定在先、配额登记在先、个人格不存原始数据。

## 守卫自查
追加前 `chair-pre-append-guard.mjs duanshi-ledger-storage-scheme <脚本>` pass exit 0（追加前复核一次仍 pass）；追加后本节 1 处，深查重复元素 id 0、坏锚点 0、标签平衡（并行增长，驾驶舱字节报告时重数）。

## 边界照实
`ruling=null`、`productionLanded=false`、`autoDelete=false`、`executed=0`、`productionReady=false`；金额恒 null，军师 API 不外卖，终裁归 James；截图未做（装机须批准）。

待指挥官裁：落点三选项取舍、留存档定版、归档/删除双人层级、配额登记口径与落生产时点。
