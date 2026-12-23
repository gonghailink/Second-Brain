# S4 交付证据：ERP 零后悔预备更新守卫自查（2026-12-22）

停刷模板，待指挥官验收，不自销账。本地样机，金额全合成，未部署、未接真账。

## 补的缺口
W1-W5 干跑已真建（13/0）、解锁集更新已回链 prepBuilt 5/5（20/0）、晨包扩二十一件 315/0，但逐件就绪复跑、正式执行门（owner/注入字段/停报）、前置新鲜度未对版；解锁更新件晨包登记已过期（登记 20 件/295 vs 现 21 件/315）。本件逐件复跑就绪、定正式执行门、实查新鲜度，过期如实标 stale 刷新登记，原件不改不删。

## 实算结果
- 就绪 **5/5**：干跑函数现跑全绿（查数 8/4/8/6/4）、标题与解锁更新件逐件对版；现状可注入 **0/5**，三里程碑全 locked。
- 逐件正式执行门：owner（W5 含 P11 对外开闸挂 commander+james:P11、其余 commander）/注入字段含逐依赖 `rulingLetterId`+scopeCovered/scopeNotCovered/停报每件 4 条，`executionAllowed` 恒 false。
- 合成模拟：无信 id 恒 pending、部分裁定恒不可注入、合成全裁可注入 5/5 但恒不放行施工（注入≠放行）。
- 新鲜度：晨包登记过期 `morningStale=true` 如实登记，本件刷新为准；待裁保持 12 项。

## 实物（驾驶舱 files/）
- 核心 `erp-zero-regret-prep-update-core.mjs` 7,822B sha256 前缀 `d4db7b34`
- 方案件 `erp-zero-regret-prep-update-2026-12-22.json` 5,098B sha `8d96a886`（核心实跑生成，generatedAt 随重跑变）
- 验证 `verify-erp-zero-regret-prep-update.mjs` 3,940B sha `b0f13d5f`：实跑两遍 **14 pass / 0 fail**（含校验器拒自代裁/已执行/放行/生产/接真账/对外凭证非 James/金额/就绪缩水/无裁可注入/门缺信字段/W5 脱轨）；追加后回读复跑仍 14/0，回归零后悔 13/0、解锁更新 20/0 未破
- 界面节 `erp-zero-regret-prep-update-section.html` 1,422B sha `f2a64d2f` 已追加进驾驶舱 1 处：预备件输入+真按钮+localStorage

## 守卫自查
追加前 `chair-pre-append-guard.mjs erp-zero-regret-prep-update <抽出脚本>` pass exit 0；追加后驾驶舱 5,045,980B（并行增长，报告时重数）、本节 1 处、坏锚点 0、section 2835/2835 平衡；粗扫重复 id 4 个为已知 JS `var id=` 拼接假阳性（dsaaaap-/a/d/u），真重复 0。

## 边界照实
`ruling=null`、`executed=false`、`executionAllowed=false`、`constructionAllowed=false`、`productionReady=false`、金额 null；就绪只证干跑格式流程，不证可执行；截图未做（装机须批准）。

## 待指挥官裁
W1-W5 正式执行确认与顺序、逐件注入字段定版、部分裁定登记落点、过期登记刷新口径；P11 对外开闸与 P5 凭证分档报 James。
