# harness2 改进账对账第二轮 · 证据（2026-12-25）
方法正本 ../METHOD.md；改进账 ../ledger.md（8,374B，12行）。脚本 reconcile2.py 只读实核账12行 vs trial1-10 results.json/拼装链/私仓镜像/触发哨登记门，evidence.json 留档。
## 对账结果 87/87 PASS
- 行1-4主数复核不漂移：17/25→23/25、26/28→28/28、23/28→27/28、24/28→28/28（白载逐字对）。
- 行7-12新行逐数对：trial5 11/28→25/28（30,676B→3,504B，消融只A25只B13）；trial6 w2 17/36→w6 21/36（29,688B→21,611B，B增量仅w4，探索平台27/36）；trial7 base17/36→只A35/只B19/A+B35/36判定不过；trial8 base23/36→35/36（21,513B→1,092B）；trial9 base24/36→只A19/只B36/A+B36/36判定不过；trial10 base25/36→36/36（15,951B→0B）。
- 行5触发哨9/9读回7/7、行6登记门10/10读回7/7对证据。
- queries.json十格sha与results登记一致；propose/evidence/compose.patch/composed/verify十格齐。
- 拼装链九环对平：trial1→2→3→4→5 composed逐环等于下格nav，trial5 composed=trial6/7/8 nav，trial8 composed=trial9/10 nav，trial10 composed=私仓NAV-MAP=镜像（13,633B同sha）。
- 不过格不拼装实证：trial7/9 composed与各自nav同sha；trial6 w6 composed未入链（下格nav仍trial5版）。
## 偏差登记 6 条（不掩盖，待主席销账/归位）
1. 行1-4去向终点过期：仍写链入trial4版13,030B，私仓现行已13,633B（trial10 composed），须更新终点销账
2. 行7去向未销账：账写候选交主席亲改，实物trial5 composed已链入私仓现行版（13,633B）且镜像同sha，须销账（六弟盲测后定版仍欠另记）
3. 行10去向未销账：账写候选交主席亲改，实物trial8 composed已链入私仓现行版（13,633B）且镜像同sha，须销账（六弟盲测后定版仍欠另记）
4. 行12去向未销账：账写候选交主席亲改，实物trial10 composed已链入私仓现行版（13,633B）且镜像同sha，须销账（六弟盲测后定版仍欠另记）
5. 行8去向过期：w6候选未落地且已被后段零权（trial7/8）取代，账仍写交主席裁，须标取代/备查除名
6. 账表结构漂移：行9-12插在教训节之后，表格断裂，须归位表内、教训归教训节
## 诚实边界
只本地只读对账，未改账本/私仓/镜像，未推仓未部署；同席位试跑方向性疗效非独立盲测，六弟新口语集盲测仍欠，候选落地≠定版；flips=false、sellable=0、price=null、真数未翻。入仓建议 executor/skill/harness2-ledger-reconciliation2-evidence.md。
