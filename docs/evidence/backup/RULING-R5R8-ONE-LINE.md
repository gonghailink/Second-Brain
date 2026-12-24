# 备份推仓裁定 R5–R8 一句话版（2026-12-24 17:06，只本地，price=null）

图纸行：备份0/4。**一句话版落档 ≠ 已裁定 ≠ 已推仓 ≠ 已回读 ≠ 翻证，备份仍 0/4。**
源：`RULING-CHECKLIST.md`（16:45）+ `PUSH-TOTAL-REVIEW.md` + `BACKUP-PUSH-ORDER.md` + 批1/批2推仓前复核。
主席域四项，子席不代裁、不预填、不推仓；保留域 R1–R4 不在本版、不连带授权。

## 四项一句话（每项一句，主席回行/不行）

| 项 | 一句话裁定 | 行了怎样 | 不行怎样 |
|---|---|---|---|
| R5 索引件数 | 索引步4顺序表声明9件改按推仓时实际件数登记（16:45实际37、加裁定一句话四件后41、本版四件登记后45，旧数不冒充现数），复核件不另批，行不行？ | 推前重算实际件数改表，一批推索引+逐件回读 | 复核件另批，索引步4只推原声明9件 |
| R6 批2目标目录 | 批2增量只推一个目录——续推 `docs/evidence/backup-handler/` 或新推 `docs/evidence/backup-four-proofs/handler-skeleton/`，主席圈一个、不双推，行不行？ | 按圈定目录推增量，另一目录不推造双真相 | 停步2，先回读仓内 `84586709` 逐件处置再裁 |
| R7 残余3件归批 | 残余 `BATCH2-PREP.md`/`check_batch2_prep.py`/`test_check_batch2_prep.py`（6,297B）随步2同推作准备面留痕、不进 handler 回读对账，行不行？ | 改批2 manifest 纳入3件，步2一提交同推+回读 | 并入索引步4另推，步2不混推 |
| R8 verify_only 误指修正 | 批1 manifest 中 APPROVAL-SUMMARY 的 target 由误指 `docs/evidence/backup-four-proofs/APPROVAL-SUMMARY.md` 改为实路径 `docs/evidence/backup/APPROVAL-SUMMARY.md`，只回读不重推、同步刷新清单字节/sha，行不行？ | 推批1前修正 manifest 并重跑批1闸+清单对平 | 维持误指登记、回读按实路径，manifest 不动 |

## 顺序一句话

**R8 推批1前先正 → R6+R7 步2开推前定 → R5 步4开推前按实际件数定；四项未裁对应步不推，不连带其他步。**

## 纪律

- 一批一提交、上一批逐件回读对平才开下一批、漂移停推禁静默覆盖、gw 原文直传、commit 当场登记。
- origin 未核：同版 skip／异版停报主席／仓内无才推／仓内多登记不删。
- 永不入仓：合成样本、`__pycache__/`、备份包本体与明文、凭证值。
- 推仓≠翻证：四证仍认 R1–R4 回执实数，入仓只算证据实物。

## 核对（全未勾）

- [ ] R5 索引件数裁定登记
- [ ] R6 批2目标目录裁定登记
- [ ] R7 残余3件归批裁定登记
- [ ] R8 verify_only 误指修正裁定登记

## 主席裁定 2026-12-24 17:08
R5按实际件数行 R6续推docs/evidence/backup-handler/ R7随步2行 R8修正行。R1-R4保留域掌舵人未裁。
