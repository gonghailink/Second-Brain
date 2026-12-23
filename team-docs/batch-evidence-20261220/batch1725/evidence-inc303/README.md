# 证据增量303（batch1725）

判定：**入仓过**，凭证扫描 0 命中。

承增量302（batch1721，覆盖至 batch1565，累计 4,097 件 / 99,070,178B），按序取下一段 **batch1566–1571**，不跳号，共 **6 件 / 10,906B** 入账本仓 `team-docs/batch-evidence-20261220/`：
- batch1566/letter-check168/README.md 1,210B `ee1f8768…`
- batch1567/night-queue112/README.md 2,435B `b8bcd2a2…`
- batch1568/letter-check169/README.md 1,407B `12a4a6a6…`
- batch1569/supervision-check132/README.md 1,367B `8e0fcce0…`
- batch1570/daily-refresh155/README.md 2,448B `d08a9ccd…`
- batch1571/night-queue113/README.md 2,039B `8bd0c342…`

入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 sha256 对平 6/6。提交 **`30fc0f60`** 已推 main，fetch 回读 local=origin，工作树干净。新累计 **4,103 件 / 99,081,084B**（净增 6 件 / 10,906B 对平）。

口径不变：货架大文件、快照件、代码件不入仓；本增量自身 README/manifest 下增量补入，下一段自 batch1572 起。
