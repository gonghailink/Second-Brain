# 证据增量307（batch1743）

判定：**入仓过**，凭证扫描 0 命中。

承增量306（batch1737，覆盖至 batch1589，累计 4,121 件 / 99,127,707B），按序取下一段 **batch1590–1595**，不跳号，共 **6 件 / 11,583B** 入账本仓 `team-docs/batch-evidence-20261220/`：
- batch1590/daily-refresh159/README.md 2,503B `a201d589…`
- batch1591/letter-check174/README.md 1,327B `dc61a77a…`
- batch1592/supervision-check135/README.md 1,292B `51cb098c…`
- batch1593/letter-check175/README.md 1,860B `508e4d02…`
- batch1594/night-queue117/README.md 2,019B `a2912414…`
- batch1595/daily-refresh160/README.md 2,582B `53b12dd0…`

入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 sha256 对平 6/6。提交 **`7d50912d`** 已推 main，fetch 回读 local=origin，工作树干净。新累计 **4,127 件 / 99,139,290B**（净增 6 件 / 11,583B 对平）。

口径不变：货架大文件、快照件、代码件不入仓；本增量自身 README/manifest 下增量补入，下一段自 batch1596 起。
