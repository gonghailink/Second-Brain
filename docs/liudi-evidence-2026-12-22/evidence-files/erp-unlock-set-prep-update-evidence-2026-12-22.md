# S4 交付证据：ERP 解锁集预备更新守卫自查（2026-12-22）

停刷模板，待指挥官验收，不自销账。本地样机，金额全合成，未部署、未接真账。

## 补的缺口
解锁集件 W1-W5 当时只列未执行；其后零后悔干跑已真建（13/0）、晨包扩二十件 295/0。本件回链干跑实物 prepBuilt、逐件挂裁定依赖与注入序，防「预备已建」与「解锁集」两口径脱节。

## 实算结果
- W1-W5 回链 **prepBuilt 5/5**、干跑复跑全绿、`executed=false`（建成不等于执行）。
- 逐件依赖 W1←P1、W2←P2、W3←P8、W4←P9、W5←P10+P11（均在披露链解锁集内实查）；注入序 W1→W5，现状可注入 **0/5**，三里程碑全 locked。
- 合成全裁带信 id 可注入 5/5，`constructionAllowed` 恒 false；W5 部分裁定恒不可注入。无 rulingLetterId 恒 pending。
- 晨包回链二十件 295/0、待裁 12 项；前置四件实查字节/哈希登记。

## 实物（驾驶舱 files/）
- 核心 `erp-unlock-set-prep-update-core.mjs` 4,054B sha256 前缀 `53524162`。
- 方案件 `erp-unlock-set-prep-update-2026-12-22.json` 4,458B sha `9e0b3cee`（核心实跑生成，generatedAt 随重跑变）。
- 验证 `verify-erp-unlock-set-prep-update.mjs` 2,159B sha `63c3fc60`：实跑两遍 **20 pass / 0 fail**（含校验器拒 10 类）；回归解锁集 14/0、零后悔 13/0 未破。
- 界面节 `erp-unlock-set-prep-update-section.html` 1,342B sha `34a925e1` 已追加进驾驶舱 1 处：已裁项输入+真按钮+localStorage。

## 守卫自查
追加前 `chair-pre-append-guard.mjs erp-unlock-set-prep-update <抽出脚本>` pass exit 0；追加后深查驾驶舱 5,043,018B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0、标签平衡、无标题节 0、空按钮 0。

## 边界照实
`ruling=null`、`executed=false`、`constructionAllowed=false`、`productionReady=false`、金额 null；解锁/注入不等于放行施工；截图未做（装机须批准）。

## 待指挥官裁
P12 元裁定先裁确认、逐项裁定字段定版、W1-W5 注入序与开工确认、部分裁定登记落点；P11 对外开闸与 P5 凭证分档报 James。
