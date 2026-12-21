# S2 语义晨包更新总汇总证据（update5）2026-12-22

停刷模板真功能，待指挥官验收，不自销账。只汇总不执行：未代裁、未点名、未打分、未揭盲、未合并删项、未部署。

## 更新内容
- 总汇总从 17 组 69 件扩到 **18 组 73 件实物、缺失 0**（活跃 16 组 / superseded 2 组），并入上版后新交付：解锁集预备方案准备（三里程碑解锁集正式重跑10/揭盲32共9/68同轮11、现状全 locked、裁定信通用8字段+逐项专属、无信id恒pending、部分裁定恒partial、解锁≠放行 execution_allowed 恒 false、零后悔预备 W1-W8 只列未执行、校准链不在官方解锁集缺口登记、过期30天提案）。
- 解锁待裁六问登记为 `unlock_pending_questions` 独立字段；`pending_rulings` 保持 34 项不变，防与批次序更新件（pending_total=34）错位，不预减不垫数。

## 互嵌哈希循环根治（如实登记）
- update4 遗留：critical-path 方案件内嵌晨包哈希、晨包登记其哈希，验证设 1 件例外。unlock-set 同病且更严（verify 逐字比对重建件，晨包一更新其 verify 即红，总汇总不可复现）。
- 根治：两件生成器改只登记晨包文件名+待裁数校验（pending=34 断言保留），不再嵌晨包哈希；重生成两方案件后双跑验证 critical 13/0、unlock 34/0，哈希两遍稳定。晨包验证取消例外，**73 件哈希全对**。
- 两件旧证据登记的字节/哈希因此过期，以本件登记为准：critical_path_scheme_prep_2026_12_22.py sha 前缀 e216eb1c、critical-path-scheme-prep-2026-12-22.json 76a68556、unlock_set_prep_scheme_2026_12_22.py e9f7587d、unlock-set-prep-scheme-2026-12-22.json e2887ab3。内容口径未变（链长/解锁集/诚实标记同前）。

## 实物（semantic-prototype/）
- 生成器 semantic_morning_pack_total_2026_12_22.py 16,774B sha256 前缀 51a8972a：实查存在/字节/哈希+真跑各组 verify 取实数，重跑即更新。
- 总汇总 semantic-morning-pack-total-2026-12-22.json 19,839B sha d5c1774b + semantic-morning-pack-total-2026-12-22.md 7,811B sha cb29bace，生成器实跑生成。
- 验证 verify-semantic-morning-pack-total-2026-12-22.py 4,451B sha 1b44b0b9：实跑两遍（生成器连跑两遍中间各验一遍）**21 pass / 0 fail**，含 18 组/73 件/活跃16/哈希全对/解锁集诚实标记检查；记账后回读复跑见开关账。
- 改前快照留 /tmp/s2-morning-bak5/（含晨包四件+critical/unlock 生成器与方案件）。

## verify 合计
活跃 16 组真跑合计 **335 pass / 0 fail**（上版 301 + 解锁集 34），逐组真跑取实数，不抄旧报；superseded 两组（旧批次序/重复合并）不计合计。生成器两遍结果一致，口径可复现。

## 现状照实
题 100（就绪 32 / 候选待 68），评分 **0/64**，阈值 0.40，`blind_scored=false`、`winner=null`，密封键未打开、揭盲恒挡，正式重跑未执行、候选包未替换、阈值未降、新版未建、短摘未并入、评审未点名、校准集未建、批次序未执行、重复未合并删项 0、关键路径未执行、解锁集未执行三里程碑全 locked，`ruling=null`、`productionReady=false`。

待指挥官裁：十八组验收、待裁 34 项批次裁定序（含关键链/解锁集先裁、校准链依赖边补否、裁定信字段定版）。
