# 证据增量328（batch1849）

判定：**入仓过**，凭证扫描 0 命中。

承增量327（batch1842，覆盖至 batch1715，累计 4,247 件 / 99,524,918B），按序取下一段 **batch1716–1721**，不跳号，共 **6 件 / 19,023B** 入账本仓 `team-docs/batch-evidence-20261220/`：
- batch1716/night-queue143/README.md 3,028B `c53fccf7…`
- batch1717/blueprint-index160/README.md 6,541B `32cfb061…`
- batch1718/letter-check205/README.md 2,626B `9b32c31a…`
- batch1719/comms-wake-probe-v9/README.md 2,255B `9d606a6f…`
- batch1720/cockpit-office-entry-v17/README.md 3,508B `0b511656…`
- batch1721/evidence-inc302/README.md 1,065B `34b0172e…`

入仓前 5 秒稳定性复核哈希一致，仓内副本与源文件逐件 sha256 对平 6/6。提交 **`72dd0b00`** 已推 main，fetch 回读 local=origin，工作树干净。新累计 **4,253 件 / 99,543,941B**（净增 6 件 / 19,023B 对平）。

口径不变：货架大文件、快照件、代码件不入仓；本增量自身 README/manifest 下增量补入，下一段自 batch1722 起。
