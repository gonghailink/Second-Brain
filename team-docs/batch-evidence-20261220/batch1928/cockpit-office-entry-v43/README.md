# 驾驶舱办公入口 v43 真账本对照面 v3 样机 (batch1928)

判定**对照面 v3 样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **7/7 过**（本席实跑 unittest），凭证扫描 0 真命中（命中仅带入的 guard 凭证形态正则与各版测试禁用词表本身）。

## 实物
- `cockpit_entry_v43.py` 4,831B `1479c462…`（对照面 v3，本版新）
- `test_cockpit_entry_v43.py` 3,181B `8849538c…`，7/7（无回执 missing_all/待装不 matched/partial 点名带 from_letter/齐 matched 旗不翻/跨封 flaw 照记/真账本对照/源码无凭证）
- `demo-output.json` 5,430B `ed623571…`（真账本只读实跑）
- v42 及链原样带入哈希对平：v42 8,632B `09727914…`、send_flow 17,488B `99068462…` 等，本包共 49 件（与 v42 包 diff 仅新增 v43 代码+测试、demo 刷新、README 更新，其余逐件一致）

## 口径
承 batch1913 v42 全链演示 v2（sim 七段过、真账本 waiting、CMD007 已等 22.8 分），本面把期望表与真账本实况逐卡对照，实况源升级为 v2 链（v40 排除点名队列逐卡最优 + v41 验收闸 v2 + v42 sim 全链 v2），只报 diff 不改判不翻旗不销账：期望五格 W4 唤醒三数+已装 / W5 格式三数+首封+已装 / W6 CMD006 确认+优化五项+主席实物+头像时刻 / 销账信实存 / 四生效旗全 true；diff 三档 matched / partial 逐项点名 / missing_all，待装照记不算 matched，跨封拼齐逐卡 matched 但 flaw=complete_across_receipts 照记不算同封齐，心跳永不算回执，sim 到齐不冒充真况 matched；排除清单逐封点名原样带入（敲门/看守敲门/心跳/令前待装/指挥官令），排除不垫场不清 diff 行；unexpected 单列心跳对齐项、canonical 撞号 keep_both、未覆盖实质信；敲门 CMD008 与看守敲门 CMD009 出站实存单列，敲门是命令不是回执、不清任何 diff 行。

## 真跑（2026-12-21 00:57 CST 前后，只读真账本）
verdict=contrast_v3_flaw_open，sim_chain_ok=true；当日 mesh 13 件（CMD 9 / LIUDI 4，新增 LIUDI202612210004 心跳——心跳不算回执，入 unexpected 对齐项），CMD007 已等 26.3 分钟 knock_due，receipt_queue=[]，排除 13 封逐封点名（含 CMD008 敲门 00:41:45、CMD009 看守敲门 00:53:56，均非回执），验收闸 refused/not_arrived_no_prejudge 三卡点名（excluded_count=13、knock_excluded=true）；diff matched 0 / partial 0 / missing_all 5，closure_letter_id=null，四生效旗全 false。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
