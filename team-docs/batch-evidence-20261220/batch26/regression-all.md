# 全样机回归总跑（五线二十六批第5线）

- 时间：2026-12-20 11:42 CST（一手实跑，本机 python3）
- 范围：batch4–batch25 全部样机 test_*.py（31 件）+ batch26 同批兄弟线已落地 3 件 + 无 test 文件的自检件 9 件
- 方法：逐件在自身目录 `python3 test_*.py` 实跑看退出码；unittest 件另以 `python3 -m unittest` 计用例数；脚本式件取其自报 passed 数

## 判定：过

**34/34 件 test 文件全绿（退出码 0），合计 386 个用例；9/9 自检件全过。零红。**

## 明细（用例数）

| 批 | 样机 | 用例 | 结果 |
|---|---|---|---|
| batch4 | dark-lock-proto | 9 | 过 |
| batch6 | endpoint-node / service-triage | 8 / 11 | 过 |
| batch7 | intake-ledger / review-patrol | 6 / 4 | 过 |
| batch8 | service-audit | 6 | 过 |
| batch9 | service-chain | 7 | 过 |
| batch12 | cockpit-pref / matrix-switch | 13 / 7 | 过 |
| batch13 | industry-aggregate / switch-family / user-data-save | 7 / 10 / 10 | 过 |
| batch14 | ban-appeal / compute-meter / consent-gate / kb-node / vendor-onboard | 7 / 10 / 10 / 7 / 10 | 过 |
| batch15 | dual-auth-token / guanshi-qa / mother-mcp-guard / trading-signal | 22 / 10 / 12 / 8 | 过 |
| batch16 | semantic-subset | 9 | 过 |
| batch17 | night-align | 10 | 过 |
| batch20 | wave1-security | 16 | 过 |
| batch21 | wave2-switch | 18 | 过 |
| batch22 | wave3-govern / wave4-semantic / wave5-endpoint / wave67 | 37 / 14 / 7 / 25 | 过 |
| batch25 | entitlement / order-reconcile | 12 / 12 | 过 |
| batch26 | compute-chain / foundation-chain / ecosystem-chain | 12 / 8 / 12 | 过 |

用例合计验算：unittest 可计 190（含 foundation-chain 8）+ 脚本式自报 196 = **386**。

## 自检件 9 件（无独立 test 文件）

- `--self-test` 实跑过：erp-core（batch6）、erp-reconcile（batch7，anomalies_detected=3）、erp-token（batch8，cases=7）、erp-fund（batch9）、semantic-blind-rerun（batch4，合成夹具标注非盲）
- 直跑退出码 0（演示/空态诚实待补）：multi-search-verify（batch7）、guanshi-scorecard（batch6，空表 []）、guanshi-13f intake（batch8，无行待补不编分）、trading-shadow backtest（batch4，EMPTY_LEDGER 待补）

## 过程注记（诚实）

- erp-reconcile 无参直跑退出码 2 是用法提示（须带 ledger 路径或 --self-test），带 --self-test 过，非故障。
- batch26/ecosystem-chain 首跑曾红（兄弟线在制中，动态加载 consent_gate 时 dataclass 模块注册缺失），5 秒后复跑 12/12 全绿——兄弟线已当场修好，不留红。
- batch18/19/23/24 为文档/线图稿无可跑样机，不在回归面；batch25 另两件为文档。
- 本跑只验本地样机逻辑，未部署、未接生产；生产验收仍待各线待补项（真鉴权/D1 预算/开通时点保留域）。

## 结论

样机面无回归：386 用例 + 9 自检全过。可作 12:00 双账检查点的实物证据（指挥官席样机面）。
