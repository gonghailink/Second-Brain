# 生产接通七（2026-12-22 15:57 CST 实跑）

**真数明数：生产接通 6/20 → 7/20（brain-article SOCK-02 接真实 embedding 探活日志 + D1 写量 + 骨架导航清单，只读）。七件 = health 接 D1 / collection 接注册表 / backup 接 R2 清单 / data-sale 接许可池 / audit 接账本 / collab 接账本信件 / brain-article 接 embedding+D1+导航。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- brain-article 骨架 `brain-article-skeleton/brain_article.py` 不动骨；
- embedding 状态取 `embedding-probe/hourly-log.jsonl` 末行真 verdict（checked_at 2026-12-22T07:38+08:00，非实时探活不冒充；degraded 自 2026-12-20T09:00，书办 gap 177 / checked 182）；
- D1 写量经既有 `d1_usage_check.py` 实查当日 UTC 写总量（凭证进程内取用、值不输出不落盘）；
- 导航树取仓内 `docs/skeleton/MANIFEST.json` 真清单 20 目录 / 86 件 / 160,419B；
- write() 只做内存闸判定，零生产脑写、零 D1 写。

## 实跑结果（live-result.json）
- D1 写 5,311/100,000；embedding_ok=false（STILL_DEGRADED_OR_ERROR）；
- navigate team ok（tree 20）、public 拒 PERMISSION_DENIED；
- 写闸四拒实证：已验证带标签仍 EMBEDDING_DEGRADED_WRITE_BLOCKED、机器文 MACHINE_ARTICLE_TO_SHELF_POINTER_ONLY、未验证 UNVERIFIED_NOT_IN_BRAIN、无标签 TAG_GATE；
- 内存文章 0、audit 6 条；test_adapter.py PASS 5/5，可复跑 `python3 brain_article_production_adapter.py`。

## 口径与边界
- 接通 = 真生产状态（embedding 故障面 + D1 写量 + 导航清单）进骨架跑通导航/权限/写闸（数据面）；不是部署、不是 UI 上线、不是脑写恢复、不是整枝；
- embedding 恢复后须主席亲写回读销书办 177，本件不冒充已销；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
