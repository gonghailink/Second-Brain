# 证据入仓包（五线二十七批第1线）

- 时间：2026-12-20 11:42 CST（一手实查本机文件与仓内 `.gitignore`）
- 范围：指挥官席 batch1–batch26 全部实物（batch27 在制，不入本包）
- 判定：**待补**——入仓清单与安检过；实际推仓、远端回读未执行，不冒充已入仓

## 一、入仓清单（实数）

合计 **204 件、866,803B**（排除 `__pycache__`）。类型：`.md` 112、`.py` 78、`.html` 8、`.csv` 5、`.sh` 1；其中 `test_*.py` 34 件 + `test_empty.sh` 1 件。

逐批聚合哈希 = 该批文件相对路径与逐件 sha256 摘要按序再 sha256，取前 16 位；入仓后同法重算对平即验真。

| 批 | 件数 | 字节 | 聚合哈希前16 |
|---|---:|---:|---|
| batch1 | 5 | 11,994 | `c1d79265c7905fb4` |
| batch2 | 5 | 10,411 | `bbf410025535be67` |
| batch3 | 5 | 10,719 | `ef1f770ee520e9c9` |
| batch4 | 11 | 24,399 | `a76d2991a879f6fb` |
| batch5 | 3 | 10,872 | `a9d1c00dc708346e` |
| batch6 | 11 | 23,544 | `6e4db1fb97a622a3` |
| batch7 | 8 | 22,626 | `d1c3f5b38b6627a1` |
| batch8 | 10 | 85,902 | `bfa3a49afcc45385` |
| batch9 | 7 | 24,682 | `9147377394ea5b83` |
| batch10 | 5 | 22,276 | `413eb86d6b346ea4` |
| batch11 | 5 | 28,696 | `d505e6a9b7a214b0` |
| batch12 | 9 | 37,208 | `cb349d480efd1c13` |
| batch13 | 11 | 27,724 | `be58e1f40cfb751b` |
| batch14 | 15 | 45,562 | `540bf3096cfd4678` |
| batch15 | 13 | 54,290 | `f8fa358b9c7545af` |
| batch16 | 7 | 39,072 | `e7a700635f2e1467` |
| batch17 | 7 | 33,318 | `e53a8fb97bbe0a60` |
| batch18 | 5 | 22,064 | `caef590195ef7bd0` |
| batch19 | 5 | 33,912 | `59fd66b58ba6d7e2` |
| batch20 | 7 | 27,205 | `94cd4171918b2ef6` |
| batch21 | 7 | 41,589 | `810d1dc0ccc8be44` |
| batch22 | 13 | 57,345 | `5d09754b177b35b5` |
| batch23 | 5 | 31,618 | `d378bfebb6128ada` |
| batch24 | 5 | 42,685 | `b9d276245952a981` |
| batch25 | 9 | 42,427 | `c80d5ac62a50316e` |
| batch26 | 11 | 54,663 | `d97f87b919b7d57f` |

最大单件：`batch8/absorption-ledger.csv` 51,783B；无大文件风险（全包 <1MB）。

## 二、安检（实查）

- 凭证形态扫描（AWS key / GitHub token / Bearer / 私钥头 / `sk-`）：**0 命中**。
- 排除项：全部 `__pycache__/*.pyc` 不入仓（可再生）；无 `.env`、无数据库转储、无凭证值文件。
- 诚实边界：扫描只覆盖上述五种形态；入仓前执行人再过一遍 `git diff --cached --stat` 与文件名清单，异常停报。

## 三、落点（避 CI 雷）

- 目标仓：`gonghailink/Second-Brain`，落点 **`team-docs/batch-evidence-20261220/`**，按 `batchN/` 原结构镜像。
- **禁止落 `docs/`**：仓 `.gitignore` 有 `docs/*`（仅放行 dashboard-architecture），强加会重演 51 文件隐私守卫红（CI 根因，六弟已迁 team-docs 修复）。
- `team-docs/` 实查未被忽略（`git check-ignore` 无命中），正常 `git add` 即可，**不用 `-f`**。

## 四、测试证据（随包）

- `batch26/regression-all.md`：34/34 件 test 全绿、386 用例 + 9 自检全过（2026-12-20 11:42 一手实跑）。
- 证据口径：本地样机逻辑过，**未部署、未接生产**；各线待补（真鉴权/D1 预算/开通时点保留域）以各 README 为准，入仓不改变判定。

## 五、执行序（推仓人照单）

1. 镜像复制 batch1–26（排除 `__pycache__`）到 `team-docs/batch-evidence-20261220/`。
2. 逐批重算聚合哈希，与上表 26 行对平；件数 204、总字节 866,803 对平。
3. `git add team-docs/batch-evidence-20261220 && git diff --cached --stat` 人工扫一遍文件名。
4. 提交信息注明五线批次证据；推后回读远端提交号与文件数。
5. 注意：GitHub Actions 当前禁用（六弟 LIUDI027：dispatch 422，疑额度/账单，属钱保留域），推仓不触发 CI 属已知状态，不以「无 CI 红」冒充绿；Actions 重开后首跑须验隐私守卫绿。

## 六、验收五证

①远端提交号 ②远端文件数=204 ③逐批哈希对平表 ④`git check-ignore` 落点无命中记录 ⑤Actions 重开后 CI 绿运行号（待补，不阻塞入仓本身）。

五证缺一，判定保持待补，不销账。
