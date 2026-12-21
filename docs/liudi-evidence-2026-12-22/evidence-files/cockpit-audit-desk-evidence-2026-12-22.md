# S6 真功能证据：驾驶舱审计台（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署，不接真日志源、不改任何账号。

## 做成的真功能
- 逐行录入「时间,操作人,动作,对象,结果」：动作白名单 登录/读/写/删/导出/管理/授权，结果 成功/失败/拒绝；坏时间/未知动作/未知结果/短行/凭证类字段整条拒收，# 注释与中文逗号容错。
- 追加式哈希链：seq+prevHash+sha256，verifyChain 检出篡改（hash-mismatch）、跳号（seq-gap）、链断（prev-hash-mismatch）、时间倒退（time-regression）。
- 汇总：逐结果/逐动作/逐操作人计数、失败率、保留域对象命中逐名列、失败突发标记（同人失败≥3，提案口径可配）。
- 查询：按操作人/动作/结果/对象包含过滤。
- 界面节真按钮（生成审计链/查询）+localStorage，界面内链哈希为简化镜像，完整 sha256 链以核心为准。

## 实算（合成样例 7 条）
成功2/失败3/拒绝2，失败率 0.4286；成员 5 条（失败3、拒绝1）触发失败突发标记；保留域命中 1（成员/写/付款/拒绝）；篡改/跳号/时间倒退三类检出实测过。

## 实物（驾驶舱 files/）
- 核心 cockpit-audit-desk-core.mjs 4,729B sha256 `e2deea3c`
- 界面节 cockpit-audit-desk-section.html 4,896B sha `5ca562a7`，已追加进驾驶舱 1 处
- 验证 verify-cockpit-audit-desk.mjs 4,337B：实跑两遍均 18 pass / 0 fail
- 追加前 chair-pre-append-guard pass exit 0；改前快照 /tmp/s6-audit-bak/；深查驾驶舱 5,152,680B（并行增长，报告时重数）、重复元素 id 0、坏锚点 0

## 边界照实
productionReady=false、ruling=null、executed=false；审计只证谁何时做了什么，不证操作合规；截图未做（装机须批准）。

## 待指挥官裁
动作/结果集与失败突发阈值定版、与真日志源（gw/驾驶舱操作）接线方式、审计日志落点与保留期。
