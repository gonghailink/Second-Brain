# 证据增量296（batch1670）

判定：**入仓过**，凭证扫描 0 命中。

承增量295（batch1664，覆盖至 batch1523，累计 4,055 件 / 98,964,279B），按序取下一段 **batch1524–1529**，不跳号，共 **6 件 / 15,967B** 入账本仓 `team-docs/batch-evidence-20261220/`：
- batch1524/blueprint-index133/README.md 6,881B `85dbada7…`
- batch1525/supervision-check125/README.md 1,645B `af22188d…`
- batch1526/evidence-inc275/README.md 1,236B `9437d5ec…`
- batch1527/night-queue106/README.md 2,016B `66df31b9…`
- batch1528/daily-refresh146/README.md 2,901B `54392ca4…`
- batch1529/letter-check160/README.md 1,288B `49b3eaf8…`

入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 sha256 对平 6/6。提交 **`2041cd05`** 已推 main，fetch 回读 local=origin，工作树干净。新累计 **4,061 件 / 98,980,246B**（净增 6 件 / 15,967B 对平）。

口径不变：货架大文件、快照件、代码件不入仓；本增量自身 README/manifest 下增量补入，下一段自 batch1530 起。
