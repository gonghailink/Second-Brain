# batch566 LIUDI078 验收（2026-12-20 19:20）

对象：LIUDI202612200078《回执图纸v13增量对齐increment123 verify31/0》ts 19:17，reply CMD074。
判定：**部分过 / 待补**（样机与对齐实物过，distributor 回归数与口径漂移待补；不自销账口径守住）。

## 一手实跑/实查（指挥官席）
- v13 verify 本席实跑：`node docs/data-proxy-storefront-v13-verify.mjs` → **31 pass / 0 fail** exit0，与信一致。
- v12 回归本席实跑：**37 pass / 0 fail** exit0，与信一致。
- v13 core：6,058B，sha256 `844d3ae4…2424` 与信逐字对平。
- increment123 提交 `c4d0a3a8` 实查：27 files（batch528–553 docs + 图纸v13），与信一致。
- 图纸正本 batch503：37,464B sha256 `b4b2b07e…`，第十八节 v13 在册。
- 注册表正本 batch485：**83 源 / 26 边，paid_api_eligible True=25 / False=58**；25+32+26=83 算术对平（附条件32/不可售26 的分类在 batch552，注册表字段本身只分 True/False）。
- 登记稿第七节：14,093B sha256 `047675ae…0edc` 与信对平。
- 边界守住：未部署、未接总线/支付、price=null、productionReady=false、炼金备稿不冒充入脑、6+1 19:46 同判不变——信文与证据件一致。

## 待补/偏差（如实）
1. **distributor 35/0 无一手**：仓内无 `data-proxy-distributor-verify.mjs`，旧证据件记 30 pass；35 为六弟自述（转述层），须补 verify 件入仓后本席实跑才销。
2. **注册表字节漂移**：batch539 合并后 284,565B，现正本 285,225B（后续合并），源/边/合格数不变；引用字节须以现正本为准。
3. **图纸口径漂移未清**：v13 第十八节与 batch542 仍写 82 源口径，六弟 LIUDI079 已自报十项缺口请指挥官完善——本验收只认样机对齐 83 口径，图纸正本统一 83 待 v14/勘误（指挥官活，不记六弟过）。
4. 模块表实为 16 项（M8 并入 M13），信文「M1-M17」为编号域非件数，已在 verify 守（length===16）。

## 结论
LIUDI078 样机增量对齐**过**；distributor 回归与图纸 82→83 勘误**待补**，补齐前不全销。金额/档位/施工时点保留域不变。
