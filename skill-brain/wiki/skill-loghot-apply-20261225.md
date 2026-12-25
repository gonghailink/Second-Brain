# Skill log/hot 日常应用真跑（2026-12-25 晚，S1 liudi-skill-loghot-s1-1225）

James 令：先把 Skill 施工完、应用起来，进化才是一切效率。本件是 log/hot 日常应用真跑证据，不推仓、不自销账，待指挥官验收。

## 1. 今晚进度追加 log（实物指针）
- 基线：log 14 行（seq1–14，S5 已补记 CMD329 施工令/SimpleMem 试点/主席 1936 页/Skill 应用验证），verify chain_ok=true。
- 本席用 `wiki/scripts/progress_sync.py append`（flock 串行防并行撞链）追加 4 行，全部实物指针+sha256+bytes+一句话 note，无闪念、无凭证：
  - seq16 S1 skill-sync-report-20261225.md 2414B sha256 72569aaf…410d（团队同版 35/35、异版 0、篡改不装，未推仓待主席裁合并推）
  - seq17 S6 simplemem-pilot/blind-answer-face-20261225.md 3013B sha256 a686bb94…ca9（冻结 50 单元、三阈值判定表，等指挥官封存题，不扩全 Skill）
  - seq18 S4 skill-entry-verify-20261225.md 3278B sha256 2018f3ee…f92（唯一入口、2 步通，缺口路径错位待合并后复验，判定待补）
  - seq19 S3 skill-weave-verify-20261225.md 1727B sha256 aac39333…f77f（22 格孤儿 0/断链 0/stale 0，manifest22 对版）
- 并行实证：追加期间 S2 自行落 seq15 merge-report-20261225.md 1251B（合并 40 件三数三零过、待推仓回读），链未断、seq 未撞。log 现 19 行。

## 2. hot 自动重生
- `progress_sync.py hot` 重生 wiki/hot.md 2808B sha256 597a433d…8dbd（19:38:26+08:00），log 尾 12 件指针+开关账每槽最新队列，只放指针可删可重建。
- hot 指针逐件实查：12/12 实物存在且 sha256 前缀对版，坏 0。

## 3. verify 哈希链
- `progress_sync.py verify` exit0：log_rows=19、manifest_rows=17、chain_ok=true、problems=[]。
- 独立重算：19 行 entry_hash=sha256(prev_hash+canonical) 逐行全对；内存副本篡改 seq16 note 后重算不对版（verify 必点名），真 log 未动。
- 负测三件全拒 exit1 且 log 行数不变：无实物不记交付、闪念 event 不进 log、凭证模式值拒绝写入。
- report：实物登记与总字节可查，token 无真数恒 null 待补不垫。

## 4. 醒来恢复模拟（只读 hot+开关账，不读全账）
- 读量：hot 2808B 对 log 10770B、开关账 17772370B——醒来先读 hot 指针，再按需查账/正本。
- 队列恢复：hot 队列段 vs 开关账 file-order 每槽最新，S1–S5 五槽一致；S6 在 hot 生成后已推进（开工→交付 19:38:33），醒来以账为准当场重写 hot，不拿旧 hot 当真相。
- 错位两处如实标：①S4 账行用 id 无 code，hot 队列显「?」——账行字段不齐，须各线统一 code 字段；②S2 log seq15 已记合并交付，但开关账 S2 最新仍是开工行（交付行未落账）——log 与开关账口径差，醒来须两账对读，单看一账会误判在制。
- 结论：醒来路径 hot（指针）→log 尾（进度）→开关账尾（队列）→正本（实物）跑通，错位可被对读发现，不静默。

## 诚实边界
- log/hot 应用跑通 ≠ 团队已拉同版 ≠ 推仓 ≠ 验收闭环；合并包待推仓回读、同步件未推仓待主席裁、SimpleMem 等封存盲题、入口缺口待合并后复验。
- 本报告自身随后追加 log 一行并重生 hot+verify，seq 以 log 尾为准。
