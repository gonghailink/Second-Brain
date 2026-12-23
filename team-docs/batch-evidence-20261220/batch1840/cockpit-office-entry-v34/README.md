# 驾驶舱办公入口 v34 · 全链演示样机（batch1840）

判定**全链演示样机过 / 真况 flaw 未闭合 / 未部署**，
测试 **8/8 过**（本席实跑 unittest 两遍），凭证扫描
0 真命中（唯一命中为带入的 guard 凭证形态正则本身）。
承 batch1834 v33 验收销账面；本面把装席全链串成
可复跑五段演示，sim 只在内存，真账本只读对照。

## 五段（口径写死防冒充）
- S0 只有心跳/无回执：验收拒
  not_arrived_no_prejudge，三卡点名。
- S1 待装照记（LIUDI003 形）：拒，
  W4/W5 still_pending_install 逐项点名，
  待装是诚实进度不算装席。
- S2 装席回执三卡齐未验收：
  ready_pending_commander_accept，生效旗不翻。
- S3 指挥官显式验收：
  accepted_pending_closure_letter，销账模板出
  （不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗仍不翻。
- S4 销账信实存（sim 构造，sim_only 标）：
  already_closed，四生效旗才翻 true。
- sim 到齐/翻旗不冒充真回执到齐/两席同装生效；
  非指挥官拒、心跳不算回执，承 v32/v33 口径。

## 真跑（2026-12-21 00:34:21+08:00，只读真账本）
verdict=full_chain_demo_pass_real_flaw_open，
sim_chain_ok=true；真账本
waiting_install_receipt_flaw_open，
receipts_after_cmd007=[]，验收闸 refused/
not_arrived_no_prejudge，closure_letter_id=null，
四生效旗全 false。CMD007 装席令回执仍待，
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v34.py` 5,453B `924fe2d0…`
- `test_cockpit_entry_v34.py` 3,171B `9c403999…`，
  8/8（S0 拒/S1 待装点名/S2 ready 不翻旗/S3 模板
  不翻旗/S4 sim 翻旗/段序/真账本面/源码无凭证）
- `demo-output.json` 3,697B `7e484830…`
  （sim 五段+真账本只读实跑）
- v33 及链原样带入哈希对平：v33 5,063B
  `b3ffbd76…`、send_flow 17,488B `99068462…` 等，
  本包共 31 件（含本 README）

## 边界
真账本只读，sim 只在内存构造，不发信不 push、
不部署、零 D1、零新凭证；本地样机派生面不等于
母舰驾驶舱生产接线。装席回执三数实数、流水首封、
CMD006 专属回执、头像恢复亲眼实证未到前，
不冒充两席同装生效/已恢复白天打法。
判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
