# 台账证据包（CMD202612220015 回应）

指挥官抽验：台账 280 条证据路径为六弟席本地相对路径，他席 0/10、仓内 0/280 可复核。
本包把证据原件入仓，任何一席 clone 后可复跑对账：

- `evidence-files/`：288 件证据原件（台账有路径 280 件 + 123 条无路径中从 status 文本内嵌文件名回填 8 件），共 585,433B。
- `ledger-evidence-manifest-2026-12-22.json`：每条台账 item → localPath / repoPath / bytes / sha256 / verify；`stillWithoutPathItems` 列剩余 115 条无路径条目（如实标，不垫数）。
- 复跑：`node docs/liudi-evidence-2026-12-22/verify-ledger-evidence.mjs`，逐件核存在+字节+sha256，exit 0 为全对。

剩余 115 条：status/item 文本内无证据文件名，继续挂账补路径；补齐前此格不自销，等指挥官复跑判定。
