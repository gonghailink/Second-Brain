# ECB 源状态更新备稿（batch497/ecb-registry-update）

判定：**备稿过 / 正本合并待指挥官裁**（未覆盖 v5 正本、未改消费者）。
测试 6/6 本席实跑，注册表回归 batch265 8/8 不破，凭证扫描 0。

## 缘起
v5 正本 `ecb` 只登记 batch437/457/471 三批（124,035 行），shelf 只写
batch437，probe 仍是旧「超时20s未通,待复核」；batch482 调整增速与
batch493 各国增速已交付未入册。

## 备稿内容
- `build_patch.py` 读五件 manifest，复算货架字节/sha256/数据集行数和，
  乐观锁校验 before 与现行 v5 条目逐字相等。
- `ecb-registry-patch.json`：after 条目——五批合计 **150,255 行**
  （437 首采 106,623 + 457 MIR 9,280 + 471 BSI 贷款 8,132 +
  482 调整增速 3,428 + 493 各国增速 22,792），本次新增登记 26,220 行；
  probe 修为 2026-12-20 复核通（493 另 2 键 404 如实）；
  rows_total/shelf_detail 五件/gaps 4 条结构化；
  conflict_check 扩写（Eurostat 分工、T 后缀调整/未调整、U2 季调
  headline/各国 NSA、名义 Euribor 不在 FM、Frankfurter 可退役）。
- `source-registry-v5-ecb-candidate.json`：仅替换 ecb 一条，余 81 源/
  25 边/炼金 7 逐字不变，`registry2_audit.audit()` 实跑过（82/25/7）；
  collection 采集记录与 freshness_sla 原样保留。

## 合并法
以 patch.after 替换 ecb 一条，计数不变；合并前验 base_sha256 与
before 乐观锁（并行线改过正本须重基）。

## 待补
MIR 存量利率面、企业分行业/住户分期限、2019 前回填、Frankfurter
退役对账、目录卡入台账 5356d4c6（脑嵌入阻断）、货架入仓/观势真接线/
日月节律、生产时点保留。未部署未接生产总线。
