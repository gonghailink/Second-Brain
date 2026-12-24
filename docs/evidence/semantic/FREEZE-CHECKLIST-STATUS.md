# 冻结清单七项状态表（图纸行：语义 0/68）

2026-12-24 立。照 `EXA-ID-ALIGN-FREEZE.md` §七逐项登记实况。
**判定：NOT_READY，未冻结**——七项 done 3 / partial 2 /
not_done 2，全勾才算冻结，缺一不采。只本地，未联网未采集，
语义真数 **0/68**、对照 **0/100**、身份已登记 **0/90**，
`price=null`。

草案 v2 现版 sha256 快照：`000f16e406c32338a5418e474bd83c445b49ba3e624b43b466e829819f68d213`
（本表登记时实算；草案任何改动使快照失效，定版后重算登记，
快照≠冻结登记。）

| # | 冻结项 | 状态 | 证据（本地实物） | 下一步 |
|---|---|---|---|---|
| 1 | 金标身份登记表逐题填死（扩68+原32，官方URL/域名一手核，long-en accession锚段齐） | not_done | gold-identity-100.template.jsonl合表100行已备；check_gold_identity.py实跑registered 0/90 PASS（结构过≠登记齐）；gold-identity.jsonl工作表尚不存在 | 16类分批一手核登记90/90+双人复核（IDENTITY-BATCH-SCHEDULE.md），通道获批后开工 |
| 2 | 追踪参数剥除清单列全 | done | EXA v2§二.3入清单 strip_exact94/prefixes9/preserve53，机器件sha256 56b305a1617d0b2f79d5ad1b361162891050f0fb7e1cec2876b8027931000fd7，指挥官2026-12-24 15:37批准，拿不准保留 | 照v2执行；改清单须新版全批重判 |
| 3 | 拒答FAR甲/乙勾定 | done | 指挥官裁定2026-12-24 15:30：FAR甲盲评同口径分开报（EXA-ID-ALIGN-FREEZE.md文末） | 照甲执行，不再议乙；采后禁看分布改阈值 |
| 4 | L4 near-miss、L2-aux、version_mismatch三标记报告格式确认（单独报、不进差≤2） | done | 三标记定义与单独报口径已写入草案§四/§六；报告表式THREE-MARKER-REPORT-FORMAT.md（sha256 1db4bd35bc5a5166e0ef640de76de59edd8ab93534dafa9127916279161cf952）+模板+校验闸，指挥官2026-12-24 15:39确认表式、冻结第4项可勾 | 照表式执行，单独报、不进差≤2；改表式须重新确认，未采不填数冒充零结果 |
| 5 | 判定人选定（≠采集人）+待补不计命中确认 | partial | 判定人≠采集人、待补不计命中已写入草案§六；判定人人选未定 | 采集前指定判定人并与采集人分离登记 |
| 6 | 本文件sha256登记+主席签字日期 | not_done | 草案v2现版sha256快照000f16e406c32338a5418e474bd83c445b49ba3e624b43b466e829819f68d213（本表登记时实算，草案改动即失效）；未登记入草案冻结栏、无主席签字日期 | 七项齐后定版算sha256登记+主席签字，签字前不算冻结 |
| 7 | 与COLLECTION-APPROVAL.md G7、EXA-ROUTE-DECISION.md裁决栏对平 | partial | 路由A案已裁（2026-12-24 15:29）；COLLECTION-APPROVAL G7勾选栏仍空、钥匙注册+vault未批（凭证保留域） | G7勾选与裁决栏对平+钥匙批+vault+gw只读器官登记+额度一手核齐才开采 |

## 读法

- done 只认已裁/已落且可回读的实物；partial 是口径已写、
  人选/格式/对平未齐，不算勾；not_done 不许以准备件冒充。
- 本表与机器件 `freeze-checklist-status.json` 同源，
  `check_freeze_checklist_status.py` 校验计数与判定；
  状态变更须改两处并重跑校验，禁只改表不改机器件。
- 冻结前置另有钥匙批（保留域）+ gw 器官登记 + 额度一手核，
  不在本七项内、同样未齐（见第 7 项下一步）。
