# 开关目录同步机器对账核 stage（2026-12-29 S2真活）

判定：待补——跨面同步机器对账核已施工亲测，真面喂入只剩
中级配额分叉一条阻断（具名不自裁），真数格未翻（本地准备）。
本地攒批交指挥官统一推，未推仓、未部署、不自销账。

## 亲读与缺口

- 承散文核查 `switch-catalog-sync-check-20261229.md`（已入批23）：
  目录单真相成立，但四差异全靠人眼——中级配额分叉、19卡未接线
  （category-cards wiring stage 已另补）、advanced 表含
  matrix_group_chat（feature-table reserved audit stage 已另补）、
  价格锚带与目录价并存。任一面改动后无机器复核同步。
- 亲读四核（本地 sb434 滞后树，推前远端重对齐）：
  package-four-tier 4,094B `d6244fcb`、feature-registry 4,420B
  `cc31343f`、membership-tier-switch 14,628B `716379b9`、
  data-category-registry 10,430B `25766212`、
  data-type-sale-unit 8,102B `ac11f1f2`。

## 施工（stage 两件同批推勿单推测试）

`push-stage-s2-switch-catalog-sync/src/lib/`（目标主仓 `src/lib/`）：
核 11,003B `a8b775a5` + 测试 5,349B `233f9632`。纯核零 IO，
各面作供给证据喂入，期望类数配置供给不编造，分叉只具名
不选边（`fork_resolved_by_core=false` 恒定）：

- 档位开关表对注册表：未登记/非 public/重复逐名、超集链
  缺名具名、free 开关标 advanced 阻断；registry advanced
  标记落在 entry/medium 的逐名 warning（目录标记≠高级档，
  防读者误读）；保留名出现在目录档位 warning 具名。
- tier-switch defaults 必须恰等于目录表减保留开关，逐档
  missing/extra/保留泄漏具名——派生漂移即第二真相。
- package plan 面 features 逐档对版目录表；price 非 null、
  purchasable 非 false、anchor_is_final_price 非 false 逐档
  阻断（锚带冒充现价机器拦）。
- 19 类：类数对配置期望、id 重复、seq 恰 1..N 连续、
  license_blocked 非布尔具名。
- 售卖 deep_quota/depth 单调不回退、配额不超类数；与矩阵面
  配额逐档对账：矩阵 null=已购不限，只在售卖配额已覆盖
  全类时才算一致，否则 `deep_quota_fork:<档>:sale=N:matrix=…`
  具名阻断。
- 敌意输入：未知/声称字段整拒（塞 sellable=1 具名）、只读
  自有数据属性 getter 不触发、继承字段读 absent。

## 验证亲跑

临时落 sb434 vitest **8/8 绿**，临时副本已删、该路径 git
干净；未跑全量 tsc 不冒充全绿。真面喂入（注册表+四档表+
defaults 派生+19类+售卖默认+矩阵配额 free0/entry1/medium
不限/advanced 不限+package plan）阻断恰一条：
`deep_quota_fork:medium:sale=5:matrix=unlimited`——与散文
核查同结论，机器复现；矩阵配额改 5（模拟裁定落矩阵）即
全清呈报。warning 含 advanced 表保留名 matrix_group_chat
与 entry/medium 开关 advanced 标记逐名。

## 卡点

指挥官裁中级配额落点（矩阵核受闸 / 售卖面独有）→ 推 stage
两件远端重对齐 → 裁后两面同轮对齐喂本核复跑全清 → 白天
12:00–20:00 部署回读。硬闸不变：sellable=0、charging=false、
price=null、purchasable=false、三锁 0/19、真数 0/118、
facade_ready=false。
