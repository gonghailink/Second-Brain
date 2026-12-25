# Skill catalog trigger 补齐报告（2026-12-25，S4 liudi-skill-trigger-s4-1225）

结论：`catalog-15skills.jsonl` 登记层 8 个空 trigger 已逐技能读正本 `SKILL.md` 后补齐，复验 15/15。只改登记层 trigger 字段，正本一字未动，不自销账，待指挥官/主席验收。

## 改前实数

- catalog 15 行，trigger 为空 8/15，有 trigger 7/15。
- 15/15 指针存在，登记 bytes/sha256 与正本实查一致（改前即无漂移）。
- 改前快照：`~/workspace/nexus-prime/snapshots/catalog-15skills.jsonl.20261225-1938-triggerfill.bak`，sha256 `dec24c0874271d9bf7fdc70e32dd03ff5a36f6ce0438d88a30ee5968d97c14bc`（与改前 catalog 同哈希）。

## 补齐的 8 条 trigger（依据正本标题与首节）

| skill | 补入 trigger | 正本依据 |
|---|---|---|
| all_language_retrieval | 跨语言检索/采集/问答时用：目录卡先登记查询语言与术语层（与国家分开），用源语言查官方原文、译回作答并保留原文证据；零结果先怀疑语言/术语错配，不下无数据结论。 | Register the language before you query / Query in the language of the source / Treat zero results as a language suspect first |
| approval_channel_discipline | 系统访问/部署/升级/开启/下载/装机/拉模型/推仓等会弹授权卡的操作前用：先跑预检算卡数、走零卡路线、写合并一张卡、超一张开工前说清，夜里不弹新卡卡住换线。 | Count every card the job can spring / Take the zero card route first, then merge |
| external_skill_fusion | 找外部Skill/项目补缺口时用：每缺口多候选（X看高手分享、GitHub看多开发者多用户），逐件核来源/许可证/星数真伪，抽器官融合不整包照抄，候选带地址与类型。 | Find several candidates for each gap first / Evaluate before you fuse |
| immediate_implementation_dispatch | 已批准多步/多席工作派工与收尾时用：备稿不算推进，同轮派施工席并点名唯一操作人、证据与阶段汇报；主席亲施工带内容、六线逐线补位、回话后置，件数不算开发。 | A draft is not progress until the next step is dispatched / Slice large work by function, skeleton first |
| local-turnstile-route | 云浏览器撞Cloudflare Turnstile verify-then-reset循环判bot时用：判死云路线，改本地有头浏览器+自有住宅出口，先验出口、坐标点击控件、守慢守卫与重试纪律。 | 认清判死信号 / 搭本地路线 / 开工先验出口 / 点 Turnstile 控件 |
| metered_database_read_guardrail | 启用轮询/哨兵/心跳/日志扫描等后台查询前用：先算每跑读行×日跑次对免费额度预算，查询加时间窗与索引、无界扫描改缓存/点查，部署后按语句级用量证明烧读已停。 | Budget the reads before enabling the watcher / Bound every background query / Prove the burn stopped |
| second_brain_write_verification | 写/改大脑文章前后用：先全文读原文、原地改不新建、记字数快照，写后全文回读对版才报落地；掌舵人原话逐字保留、理解另标，授权错误先核原文未变再重试。 | Prepare the write / Verify by full text / Handle credential scope |
| zongzhangfa | 重大问题/下结论/交数字/设计系统引擎采集源/评估新能力、或卡住三情形时先用：方向先行、多路并行取源、一手硬数据优先、交叉验证、基线对照、底层仲裁、融合成活系统。 | 触发时机 / 第一步：方向先行 / 第二步：八条执行 |

## 复验实数（改后实跑）

- catalog 15 行，trigger 为空 0/15，有 trigger 15/15。
- 15/15 指针存在，登记 bytes/sha256 与正本实查一致。
- 除 trigger 外其余字段（skill/name/pointer/bytes/sha256/status）与改前逐行一致；15/15 正本 sha256 改前改后一致，未改正本。
- 改后 catalog：7722B，sha256 `9c6f8066a2fbd611d9af4c4f1158efc26cc653080495819c3b28aedddf9d1493`。

## 诚实标注

- 本片只补登记层 trigger，不等于 Skill 已被日常触发应用验证，不等于团队同版（catalog 改动未推仓），不自销账。
- trigger 为登记摘要，正本仍是唯一真相；摘要与正本冲突时以正本为准。
