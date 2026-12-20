# 驾驶舱办公入口 v2 · 真数据面（batch1602）

判定**真数据面本地样机过 / 未部署**，测试 **10/10 过**
（本席实跑 unittest），凭证扫描 0。承 batch1598 入口契约
10/10，掌舵人 2026-12-20 23:53 令完善好应用好。

## 接了什么真数据
- 数据源：账本仓 `mesh/events/2026/12/20/*.json` 只读枚举，
  不写账本、不部署、不暴露总线/大脑。
- 工单计数由开关词派生：开工=open、接上=in_progress、
  交付=delivered、销账=closed；回执/同步单列；无开关词
  =未分类隔离面，不冒充工单。
- 未读：对方来信减 seen 水位（接轮询状态档
  `seen_letter_ids`）；在场：各席最新信 `ts_bj`。
- 质量面：交付/销账缺 evidence 逐封点名；开工无 reply
  =未回工单逐封点名；坏 json 计 parse_errors 不崩。

## 真跑快照（2026-12-20 23:54 CST 本席实跑）
- 当日信件 226 件：open 9 / in_progress 9 / delivered 7 /
  closed 11 / claimed 0 / blocked 0；回执 3、同步 2、
  未分类（无开关词）185、parse_errors 0。
- 缺 evidence 的交付/销账 8 封（CMD096-100、CMD105、
  LIUDI104、LIUDI105）——格式隔离的真面孔，不藏。
- 未回开工 4 封：CMD087、CMD092、CMD102、CMD111。
- seen 水位 219 时未读 0；在场 commander 最新
  23:53:54、liudi 最新 23:48:00。
- 通话仍 `OFF_RESERVED` 灰显含管理员，聊天仍诚实标
  `polling_2min`，不冒充真实时/已上线。

## 边界
本地样机接真数据面 ≠ 生产接线。信到即醒、事件层、
五灯真信号、母舰聊天面按 batch682 序列；判定
2026-12-25；脑登记待 embedding。
