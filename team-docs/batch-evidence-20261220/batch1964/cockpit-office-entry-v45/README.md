# 驾驶舱办公入口 v45 装席演练样机 (batch1964)

判定**装席演练样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **8/8 过**（本席实跑 unittest），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v45.py` 6,506B `a4179ff0…`（装席演练面，本版新）
- `test_cockpit_entry_v45.py` 3,283B `111ceb71…`，8/8（演练过+回滚/暂存损坏抓出/暂存缺件抓出/原包不动/闸 blocked 点名/闸 ready 门/真账本演练面/源码无凭证）
- `demo-output.json` 5,982B `01816aa1…`（真账本只读实跑；内含整包 manifest 快照，README 定稿后其 README/demo 两行字节以本文件与 demo 实物为准）
- v44 及链原样带入哈希对平：v44 5,298B `90d7221e…`、send_flow 17,488B `99068462…` 等，本包共 53 件（与 v44 包 diff 仅新增 v45 代码+测试、demo 刷新、README 更新，其余逐件一致）

## 口径
承 batch1943 v44 最终包草案（final_pack_draft_pass_real_flaw_open、diff 0/0/5、pending 五项、两案 blocked_pending_receipts、回滚锚 send_flow `99068462`），本面在草案之上做装席演练，只在临时目录演练、永不碰生产流水：预检回滚锚对平才许开演；整包暂存进临时目录逐件 bytes+sha256 对 manifest 复核，漂移点名；演练内自测（件数对平、send_flow 哈希仍为回滚锚、v44 模块在包内）；回滚删暂存、原包逐件哈希演练前后不变，生产仍 v6 流水；故障注入（暂存损坏/缺件）必须被复核抓出且回滚干净，不许带病判过。真装席闸：清单 pending 未清一律 blocked_pending_receipts 逐项点名，演练过不等于已装席，execute 恒保留指挥官流水，销账信实存前 effective=false。

## 真跑（2026-12-21 01:08:39+08:00，只读真账本）
verdict=install_drill_pass_real_flaw_open，pack_verdict=final_pack_draft_pass_real_flaw_open，sim_chain_ok=true；演练四步全 ok（precheck_rollback_anchor / stage_and_verify drift=[] / drill_selftest / rollback_original_untouched），drill_pass=true、rollback_ok=true、production_touched=false；当日 mesh 13 件（CMD 9 / LIUDI 4，心跳不算回执），CMD007 已等 37.4 分钟 knock_due，receipt_queue=[]，排除 13 封逐封点名；diff matched 0 / partial 0 / missing_all 5，pending 五项全点名（W4/W5/W6/销账信/生效旗），install_gate=blocked_pending_receipts 逐项点名，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 53 件 / 331,588B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
