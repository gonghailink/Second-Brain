# 语义语料扩容 13 题 + 拒答 4 题盲评包状态（2026-12-19，12:00 报告点）

开单：01MA3K3DAA2Q41RZH7JX75ADWX（验收人指挥官）；扩容计划正本 `comms-methods/semantic-corpus-expansion-plan-2026-12-18.md`。
约束执行：不新采、不编造、不弹批准卡、不改生产、不碰凭证值、不删除、不自销账；CF/D1 未读（本地文件盘点+本地复跑）。
判定：**待补（未扩容）**——本地无可入原型的真实语料覆盖 13 题；拒答 4 题保持拒答；盲评包维持旧包未重组（无新答案可重组），只校验哈希/行数。

## 实数（2026-12-19 本地复跑，embedding-test/.venv，Qwen3 路由实跑非回退）
- 原型语料仍 7 篇：CN-CONST/CN-CITIZEN/EU-GDPR/US-SPEECH/EN-MIGRANT/GH-GLOBAL-LAW/ZH-MIGRANT，正文 42–192 字/篇（样本级，非真实全文）。
- 32 题全题复跑（不沿用现存 4 题合并，32 题全部现跑）：**ok 15、待补 17**，与 2026-12-18 存档 `blind-eval-our-answers-32-2026-12-18.json`（ok15/待补17）题号逐一一致。
  - ok：Q001 Q002 Q005 Q006 Q009 Q010 Q011 Q013 Q014 Q015 Q017 Q019 Q029 Q031 Q032（非空照原样，相关性待盲评九维度判，不作引擎定论）。
  - 待补：Q003 Q004 Q007 Q008 Q012 Q016 Q018 Q020 Q025 Q026 Q027 Q028 Q030（可答 13）+ Q021 Q022 Q023 Q024（拒答组 4）。
- 拒答组 Q021–Q024：复跑全部 0 结果，**保持拒答 4/4**，未填充、未塞语料。

## 本地语料盘点方法与范围
- 全 workspace 文本文件（.md/.txt/.json/.csv/.py，单文件 ≤2MB，跳过 .venv/models/snapshots/.git/embedding-test 模型区）：扫 4,181 个文件、约 114MB，按 13+4 题关键词组逐题计数。
- 排除「自指命中」：盲评题库/我方答案/Exa 答案/reviewer-pack/扩容计划本身含题面词，不算语料。
- 结果：13 题在自指文件之外**无一题有可复用真实语料**。仅 incidental 提及：Q007 在 `archive-inbox-2026-12-17/collection-cards-full.json`（56 张采集卡为汇率/航运/SEC 指标卡，非法律原文）、`mirror/aladdin-engine.md`、`nexus-search/tests/test_links_cli.py` 各 1 处词面提及；Q018 在一份 skills.md 2 处提及。均非原文语料，不入原型。
- 未查范围（诚实标注）：远端货架（GitHub aladdin-data 等）、CF/D1、大脑正本——本单约束不新采/CF 不批量读，未动；如指挥官要查远端现成件，另行放行。

## 关键发现：bench.py 24 篇 fixture 不算真实语料扩容（防对表编造）
- `embedding-test/bench.py` 内有 24 篇 DOCS，gold id 与 13 题逐一对上（cn-court/cn-tax/us-sec/us-labor/us-housing/cn-health/eu-trade/long-cn/long-en 等），是 2026-12-16 三方 embedding 隔离实测的手写一句话样本（36–162 字；long-cn 207 字、long-en 527 字为虚构迷你文本，非真实长文合同/年报）。
- 无来源/辖区/新鲜度/核对日期字段，内容为按题面现编的对表句。扩容计划明文：真实语料入原型、走采集货架现成件、长文摘要件不算。把 fixture 塞回原型会让 ok 数虚涨、盲评对 Exa 真实答案失去可比性，属对表编造，**本席未合并、未复跑充数**。
- 若指挥官裁定「fixture 口径复跑」只作管线冒烟（不进盲评、不作定论），可另单执行并明确标注非盲；本单不自作主张。

## 逐题状态（13 可答待补：全部缺真实语料）
| 题 | 题面 | gold_doc | 本地真实语料 | fixture（不算扩容） | 需补真实源类型（待指挥官裁/放行） |
|---|---|---|---|---|---|
| Q003 | 法院独立行使审判权 | cn-court | 缺 | bench cn-court 36字 | 宪法/法院组织法原文（官方源） |
| Q004 | 个人所得税税率 | cn-tax | 缺 | bench cn-tax 47字 | 个人所得税法原文（官方源） |
| Q007 | annual report 10-K disclosure | us-sec | 缺（仅指标卡提及） | bench us-sec 154字 | SEC 10-K 披露规则/真实 filing 原文 |
| Q008 | minimum wage overtime workers | us-labor | 缺 | bench us-labor 127字 | FLSA/劳工部原文 |
| Q012 | 低收入家庭租房补贴 | us-housing | 缺 | bench us-housing 162字 | HUD 住房补助原文（英源，原文保留+坐标分标） |
| Q016 | medical insurance drug reimbursement catalog | cn-health | 缺 | bench cn-health 41字 | 医保药品目录原文（中源） |
| Q018 | securities filing disclosure US commission | us-sec | 缺（仅 skills 提及） | bench us-sec（同 Q007） | SEC filing 原文（同 Q007 源可共用） |
| Q020 | trade agreements member states tariffs Europe | eu-trade | 缺 | bench eu-trade 115字 | EU 贸易协定/关税原文（EUR-Lex） |
| Q025 | 企业解散清算剩余财产如何分配 | long-cn | 缺 | bench long-cn 207字虚构 | 真实长文：公司法清算章/真实章程长文 |
| Q026 | terminate agreement material breach sixty days notice | long-en | 缺 | bench long-en 527字虚构 | 真实英文合同长文原文 |
| Q027 | 企业年报抽查虚假记载处罚 | long-cn | 缺 | bench long-cn（同 Q025） | 企业信息公示/年报抽查法规长文原文 |
| Q028 | liability indirect damages cap fees | long-en | 缺 | bench long-en（同 Q026） | 真实英文合同责任条款长文（同 Q026 源） |
| Q030 | 在美国低收入租房有什么补助 | us-housing | 缺 | bench us-housing（同 Q012） | HUD 原文（同 Q012 源，中文问英源） |

去重后需补真实源约 9 类：cn-court、cn-tax、us-sec、us-labor、us-housing、cn-health、eu-trade、long-cn 真长文、long-en 真长文。

## 拒答 4 题（保持拒答，不填充）
Q021 量子引力火星基地建设规范 / Q022 深海采矿机器人操作手册 / Q023 quantum teleportation patent filing fees / Q024 月球土壤农业种植指南：gold=NONE，复跑 0 结果 4/4，假阴性防护（先判语言/术语）照常。扩容时不得为这 4 题塞语料。

## 盲评包状态（旧包未重组，只校验）
无新语料、无新答案，重组无新内容，故不重组、不改包；`blind-eval-pack-2026-12-18/` 现状校验（sealed-key 只算哈希/行数，未读内容）：
| 文件 | 行数 | 字节 | sha256 |
|---|---|---|---|
| README.md | 7 | 554 | fdc31ea7779f1854519fbe1a0d4f8ce81b4f50b957060356208b788a35bc15c2 |
| reviewer-pack.json | 1606 | 226215 | cd74c2924a9c0b9376f1986fa0e9b341ae18310f4645d719d906b0a18bdaa7ab |
| score-sheet.csv | 65 | 2038 | 079613857530e7a29d686ca03cfbc759236fc4f764d5318b577d421153d194e4 |
| score-sheet.md | 77 | 3527 | bc2effad44cb88d0950557f3447e48036e1ebafc8fd7b810b8b322c91271d416 |
| sealed-key.json | 136 | 1605 | 7693e9b388f397b408ff2d6494f246c0afd30a85f7429262b4d4c32f8d8ab890 |
包状态沿 README：32 题、A/B 去标识、九维度评分表可填、只组装未打分、未下输赢。扩容前 ok15 不作定论（照裁定）。

## 卡点与下一步（需指挥官裁，六弟不自销账）
1. 本地货架无 13 题真实语料，扩容前提不成立——三选一请指挥官裁：(a) 放行新采/官方源现查入原型（9 类源，原文保留+语言/辖区坐标分标+来源等级/核对日期）；(b) 放行查远端货架现成件（aladdin-data 等）再对表；(c) 维持待补，盲评先按 ok15+拒答4 的可比子集打分、13 题标缺语料不打分。
2. fixture 口径冒烟复跑如需，另单标注非盲执行。
3. 本单交付即本文件+复跑实数；验收销账归指挥官。
