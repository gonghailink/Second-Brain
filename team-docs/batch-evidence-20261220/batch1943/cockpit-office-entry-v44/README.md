# 驾驶舱办公入口 v44 最终包草案样机 (batch1943)

判定**最终包草案样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **7/7 过**（本席实跑 unittest），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v44.py` 5,298B `90d7221e…`（最终包草案面，本版新）
- `test_cockpit_entry_v44.py` 3,646B `9e12da17…`，7/7（清单哈希对平/草案 blocked/草案 ready 门/清单 pending 点名/清单 done 只认 matched/真账本草案/源码无凭证）
- `demo-output.json` 12,534B `1bfa8104…`（真账本只读实跑；内含整包 manifest 快照，README 定稿后其 README/demo 两行字节以本文件与 demo 实物为准）
- v43 及链原样带入哈希对平：v43 4,831B `1479c462…`、send_flow 17,488B `99068462…` 等，本包共 51 件（与 v43 包 diff 仅新增 v44 代码+测试、demo 刷新、README 更新，其余逐件一致）

## 口径
承 batch1928 v43 真账本对照面 v3（contrast flaw_open、diff 0/0/5、排除 13 封），本面把办公入口链收成最终包草案，只出草案不生效：整包 manifest 逐件 bytes+sha256 实算、清单自洽才判草案过；对齐草案两案（心跳序号三位/四位分号、ledger_hint=heartbeat 扩枚举 vs 心跳豁免）装席回执未齐一律 blocked_pending_receipts，草案不裁定、不改生产流水；装席清单逐项对真账本 diff（W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认 / 销账信 / 生效旗），未到逐项 pending 点名，心跳/敲门/待装照记不清项；回滚锚生产仍 v6 流水 send_flow 哈希 `99068462` 对平才许谈换包；sim 全链与对照面原样带入，sim 过不冒充真况，销账信实存前 effective=false。

## 真跑（2026-12-21 01:03:43+08:00，只读真账本）
verdict=final_pack_draft_pass_real_flaw_open，sim_chain_ok=true，rollback_anchor ok=true；当日 mesh 13 件（CMD 9 / LIUDI 4，心跳不算回执），CMD007 已等 32.4 分钟 knock_due，receipt_queue=[]，排除 13 封逐封点名；diff matched 0 / partial 0 / missing_all 5，pending 五项全点名（W4/W5/W6/销账信/生效旗），对齐两案均 blocked_pending_receipts，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 51 件 / 321,969B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
