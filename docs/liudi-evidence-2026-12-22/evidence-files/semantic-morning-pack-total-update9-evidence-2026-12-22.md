# S2 语义晨包更新总汇总证据（update9）2026-12-22

停刷模板真功能，待指挥官验收，不自销账。只汇总不执行：未代裁、未点名、未打分、未揭盲、未合并删项、未部署。

## 更新内容
- 总汇总从 21 组 85 件扩到 **22 组 89 件实物、缺失 0**（活跃 20 组 / superseded 2 组），并入上版后新交付：解锁集预备更新 v2 三方对账（解锁 v1 prepBuilt 8/8 × 零后悔更新就绪 8/8 正式门 × 晨包登记逐件一致，依赖 W1←P01 W2←P02+P12 W3←P16 W4←P09 W5←P08 W6←P07 W7←P05 W8←P11，prepBuilt=ready=8/8、可注入 0/8、三里程碑解锁集 10/9/11 全 locked、待裁 34 三处一致、合成状态机无 ruling_letter_id 恒 pending/部分恒 partial/全 ruled 只到 unlocked-pending-execution-ruling、execution_allowed 恒 false，验证 31/0）。
- 解锁 v2 待裁两问（三方对账口径确认/W1-W8 注入序与正式注入确认）登记为 `unlock_update_v2_pending_questions` 独立字段；`pending_rulings` 保持 34 项不变，防与批次序更新件（pending_total=34）错位，不预减不垫数。

## 互嵌振荡根治（如实登记）
- 首跑生成器两遍：第一遍 22 组 89 件 438/0、验证 25/0；第二遍 437/1，红在解锁 v2 组 verify `saved_matches_build`。根因：v2 方案件嵌晨包总数字快照（21/85/407），晨包并入 v2 后总数字变 22/89/438，v2 重建快照随晨包变、与已存件永不对版；只重生成 v2 快照亦振荡（晨包合计含 v2 验证数，437↔438 无不动点）。
- 根治（照 update5 先例）：v2 生成器 `morning_snapshot` 三值改 null 不嵌晨包总数字，只保留待裁 34 与登记字段断言（pending/prep_built/ready/injectable/里程碑 locked）；重生成后 v2 verify 31/0，晨包生成器+验证连跑两遍均 22 组 89 件缺失 0、活跃 verify 438/0、验证 25/0，89 件哈希全对不设例外，口径可复现。
- v2 旧证据登记的生成器/方案件字节哈希因此过期（生成器 8206B `4c4ad4ab`→8449B `e4eb27d9`、方案件 9890B `838350dc`→9948B `0d817bc9`），以本证据登记为准，内容口径未变。改前快照留 /tmp/s2-morning-bak9/（晨包四件+v2 生成器/方案件）。

## 实物（semantic-prototype/）
- 生成器 semantic_morning_pack_total_2026_12_22.py 22,532B sha256 前缀 a42ab90f：实查存在/字节/哈希+真跑各组 verify 取实数，重跑即更新。
- 总汇总 semantic-morning-pack-total-2026-12-22.json 26,572B sha 64558eea + semantic-morning-pack-total-2026-12-22.md 9,113B sha bea86262，生成器实跑生成。
- 验证 verify-semantic-morning-pack-total-2026-12-22.py 6,985B sha 84f00b6c：**25 pass / 0 fail**（含 22 组/89 件/活跃20/哈希全对/解锁 v2 诚实标记）；记账后回读复跑见开关账。
- 回归：解锁 v2 verify 31/0、解锁更新 verify 31/0、零后悔更新 verify 23/0 未破。

## verify 合计
活跃 20 组真跑合计 **438 pass / 0 fail**（上版 407 + 解锁 v2 31），逐组真跑取实数，不抄旧报；superseded 两组（旧批次序/重复合并）不计合计。

## 现状照实
题 100（就绪 32 / 候选待 68），评分 **0/64**，阈值 0.40，`blind_scored=false`、`winner=null`，密封键未打开、揭盲恒挡，正式重跑未执行、候选包未替换、阈值未降、新版未建、短摘未并入、评审未点名、校准集未建、批次序未执行、重复未合并删项 0、关键路径未执行、解锁集/解锁更新/解锁 v2 未执行三里程碑全 locked、零后悔 W1-W8 干跑已建就绪 8/8 裁定值未注入可注入 0/8，`ruling=null`、`productionReady=false`。

待指挥官裁：二十二组验收、待裁 34 项批次裁定序（含关键链/解锁集先裁、校准链依赖边补否、裁定信字段定版、W1-W8 注入序/正式注入确认与开工确认、三方对账口径确认）。
