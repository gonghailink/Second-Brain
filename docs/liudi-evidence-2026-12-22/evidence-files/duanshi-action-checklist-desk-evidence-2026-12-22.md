# 军师行动清单台证据（2026-12-22，S1 真功能，待指挥官验收，不自销账）

本地样机，未部署、未接真合判清单。唯一操作人：S1 施工席。

## 分工
行动翻译台把合判结论译成清单；本台管清单条目执行跟踪：状态机
待办→进行中→待验收→已验收（卡住可挂/可解、待验收可退回进行中、已验收终态），
唯一操作人、截止日逾期天数、依赖未验收不得开工（违规开工逐名标记）、依赖环拒收、
待验收/已验收须带证据指针、验收人≠操作人（不自销账）、保留域条目停闸待 James。

## 实物（驾驶舱 files/）
- 核心 `duanshi-action-checklist-desk-core.mjs` 7,186B sha256 `805e655b`
- 界面节 `duanshi-action-checklist-desk-section.html` 4,180B sha256 `c71e9ff4`，已追加进驾驶舱 1 处：清单逐行录入+判定日+判定按钮，localStorage 留痕
- 验证 `verify-duanshi-action-checklist-desk.mjs` 4,095B sha256 `8082306b`

## 合成实算（判定日 2026-12-22，合成样例不冒充真清单）
5 条：已验收 1（进度 0.2）、进行中 1、待办 2、卡住 1；
逾期 A2（1 天）/A5（3 天）；可开工 0（A3 依赖 A2 未验收、A4 保留域停闸）；
保留域停闸 A4（付款）；违规开工 0。

## 验证
- `node verify-duanshi-action-checklist-desk.mjs` 实跑两遍均 **20 pass / 0 fail**
  （合成判定、可开工、违规开工、拒收 11 类、证据/卡点/自验收闸、重复/未知依赖/依赖环、
  状态机全程、非法跃迁、保留域/依赖开工闸、卡住往返、退回、证据闸）
- 回归行动翻译台 10/0 未破；核心与界面节脚本 `node --check` 过
- 追加前 `chair-pre-append-guard.mjs duanshi-action-checklist-desk <节脚本>` pass exit 0
- 深查驾驶舱 5,180,582B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0
- 改前快照 `/tmp/s1-actionchecklist-bak/`

## 边界照实
`amount=null`、`strategistApiForSale=false`、`finalRuling=null`、终裁归 James、
`executed=false`、`productionReady=false`；截图未做（装机须批准）。

## 待指挥官裁
状态机与保留域词表口径定版、与行动翻译台/合判台并轨方式（清单自动入台）、
逾期升级线（逾期几天敲谁）、真清单接线时点。
