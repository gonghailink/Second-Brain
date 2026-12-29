# 三能力盲测包本地施工核查（2026-12-29 11:50 CST，slot S5，本地攒批）

判定：**待补——盲包校验缺口已补齐并亲测绿，九闸仍 0/9，未落名、未跑 trial、未解封、未判卷、六弟不自判。**
承盲评包 stage `push-stage-s2-three-abilities-blind/`（校验器原 6,674B、selftest 8/8）与记录 `three-abilities-blind-pack-20261229.md`（3,470B）。冻结口径不变：12 题×四臂=48 跑、胜线 D−A≥0.15、复合分新颖.25+多样.20+可落地.35+约束过.20、分差>0.2 或红线标记触发裁决。

## 亲读发现的缺口（已补）
1. 盲码只验 `B\d{3}` 形，B999/B000 可过 → 改为恰 B001–B048 区间 + 48 份时盲码集完整。
2. `output_sha256` 只验形不验对版，哈希与文本不符可过 → 新增 `sha256Text`，逐份验哈希=sha256(output_text)；selftest 合成数据同步改真哈希。
3. 泄臂字段只查 item 顶层，嵌套（如 rater 内 arm）与包顶层 executor_seat 可漏 → 递归查 forbidden keys（包顶层+item 全层），item/rater 未知键一律拒。
4. `makeBlindItems` 不验输入：47 跑、重复题×臂、空种子、哈希不对版都能产包 → 入口硬闸：恰 48、12 题×4 臂组合唯一、种子非空、哈希对版、输出不重复，不符抛错不产包。
5. 模块被 import 时底部 CLI 代码会误跑（读 argv 文件/退出）→ 加 main 入口守卫，import 只导出函数。
6. 名册模板无校验器 → 新增 `validateRoster`：四席互异、与执行席零重叠、内部席、盲评+无冲突双声明、可用窗、主席点名时刻齐才 `blind_roster_ready=true`；空模板如实 false。只验形、不落名。
7. 裁决触发对坏分算复合分得 NaN 静默不触发 → scored 只计双评四维全合法分者，坏分另报 problems。

## 实物（本地攒批，交指挥官统一推，推前远端重对齐）
- `push-stage-s2-three-abilities-blind/scripts/validate-blind-pack.mjs` 11,285B md5 `3cf20a3c…`
- `push-stage-s2-three-abilities-blind/scripts/__tests__/validate-blind-pack.test.mjs` 3,456B md5 `7ceafe73…`（新增，node:test 零依赖）

## 验证亲跑（全合成，零外抓零预算）
- `node --check` 绿；`--selftest` **8/8 PASS**（原口径不回退）。
- `node --test` **11/11 PASS**：合成 48 包过、B999 拒、哈希不对版拒、嵌套泄臂拒、顶层泄执行席拒、未知键拒、47 跑/重复题臂/空种子拒、makeBlindItems 哈希不对版拒、空名册模板未就绪、名册互异零重叠才过形、包模板未就绪。
- 包模板亲跑 exit=1、ready=false 五项具名，空模板不冒充就绪。

## 卡点（不跳步）
盲评四席+执行席落名归主席、预算归掌舵人保留域、指挥官 verdict revise_first 待改判、三锁 0/19 与 embedding DEGRADED 未解。正式盲包须 48 跑产出后由执行席生成、亲跑校验 ready=true 才发评者；揭臂对账在双评+裁决全齐后另跑，本件不解封不判卷。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未推仓、未部署、未接生产。不自销账，待主席验收。
