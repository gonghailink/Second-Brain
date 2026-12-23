# 驾驶舱办公入口 v4 · 推断确认流（batch1614）

判定**确认流样机过 / 原信只读不回写 / 未部署**，
测试 **13/13 过**（本席实跑 unittest），凭证扫描 0。
承 batch1610 v3 隔离收紧（未分类 185、隔离 22），
掌舵人 2026-12-20 23:53 令完善好应用好。

## 确认流设计（overlay，与账本分离）
1. 提案：无开关词历史信按 v3 四层生成推断提案；
   presence 85 自动在场不进工单，title_switch 55 与
   reply_chain 23 待确认，quarantine 22 待人工。
2. 处置三动词：confirm（认推断）/ reclassify（改类，
   必带理由）/ reject（驳回，必带理由，仍留隔离不消失）。
   确认后才进 confirmed_counts，未确认推断永不计数。
3. 跨席确认：作者席不得处置自家信（防自证），
   admin（掌舵人）可处置任一席；未知 actor 拒绝。
4. 隔离 22 逐封人工：不得 confirm、不得批量；
   改类为交付/销账必带 evidence（原信有或处置附
   evidence_ref），改类为心跳进 presence 不计数。
5. 批量确认只许 title_switch 高置信、单批 ≤20；
   reply_chain 与隔离混入逐封报 not_batch_confirmable。
6. 幂等与审计：decision_id 同载荷回放不重复记账、
   异载荷冲突拒绝；已处置不得改判；每次处置入审计
   （seq/actor/ts/before/after），overlay 可导出回放重建，
   丢 overlay 不伤账本原信（测试断言原信逐字不变）。

## 真跑快照（2026-12-20 23:55 CST 本席实跑，账本只读）
- 当日信件 226 件，提案 185：presence 85 /
  title_switch 55（commander 25、liudi 30）/
  reply_chain 23（14/9）/ quarantine 22（6/16）。
- 待确认 78、待人工 22、已确认计数 0（未做真实处置）。
- 隔离 22 构成：无推断 10、推断交付缺 evidence 7、
  推断销账缺 evidence 5；含 1 件非规范号
  LIUDI20261220046，历史只标注不改号。
- 内存模拟（不落盘）：liudi 批量确认 commander
  title_switch 前 20 件全过，计数开工6/接上9/回执2/
  同步3，审计 20 条——只证流可跑，不冒充已确认。

## 边界
本地样机 ≠ 生产接线；确认流接进驾驶舱面、overlay
落点（账本 team-docs 或 ERP 事件层）、信到即醒按
batch682 序列；判定 2026-12-25；脑登记待 embedding。
通话仍 OFF_RESERVED，聊天仍 polling_2min 不冒充真实时。
