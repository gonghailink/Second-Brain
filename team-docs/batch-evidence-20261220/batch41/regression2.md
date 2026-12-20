# 全量回归扩面（五线四十一批第3线）

- 时间：2026-12-20 11:54 CST（一手实跑，本机 python3，逐件自身目录直跑，单件超时 60s）
- 范围：batch4–batch40 全部 `test_*.py` 共 **70 件** + 无独立 test 文件的自检件 9 件复跑
- 承接：batch26 `regression-all.md`（batch4–26，34 件 / 386 例）；本件扩面 batch27–40 并全量复跑旧面，不只跑新增
- 方法：逐件 `python3 test_*.py` 看退出码；用例数取运行输出（unittest `Ran N tests` / 脚本 `N/N` 自报）；两件输出格式特殊单列注记

## 判定：过

**70/70 件 test 文件全绿（退出码 0），合计 798 个用例；9/9 自检件全过。零红、零超时。总耗时约 10.5 秒。**

扩面账对平：旧面 batch4–26 **34 件 / 386 例**（与 batch26 报告逐数全等，旧面无回归）+ 新增面 batch27–40 **36 件 / 412 例** = **70 件 / 798 例**。

## 明细（用例数，运行输出实数）

| 批 | 样机（用例） | 件/例 | 结果 |
|---|---|---|---|
| batch4 | dark-lock-proto 9 | 1 件 9 例 | 过 |
| batch6 | endpoint-node 8 / service-triage 11 | 2 件 19 例 | 过 |
| batch7 | intake-ledger 6 / review-patrol 4 | 2 件 10 例 | 过 |
| batch8 | service-audit 6 | 1 件 6 例 | 过 |
| batch9 | service-chain 7 | 1 件 7 例 | 过 |
| batch12 | cockpit-pref 13 / matrix-switch 7 | 2 件 20 例 | 过 |
| batch13 | industry-aggregate 7 / switch-family 10 / user-data-save 10 | 3 件 27 例 | 过 |
| batch14 | ban-appeal 7 / compute-meter 10 / consent-gate 10 / kb-node 7 / vendor-onboard 10 | 5 件 44 例 | 过 |
| batch15 | dual-auth-token 22 / guanshi-qa 10 / mother-mcp-guard 12 / trading-signal 8 | 4 件 52 例 | 过 |
| batch16 | semantic-subset 9 | 1 件 9 例 | 过 |
| batch17 | night-align 10 | 1 件 10 例 | 过 |
| batch20 | wave1-security 16 | 1 件 16 例 | 过 |
| batch21 | wave2-switch 18 | 1 件 18 例 | 过 |
| batch22 | wave3-govern 37 / wave4-semantic 14 / wave5-endpoint 7 / wave67 25 | 4 件 83 例 | 过 |
| batch25 | entitlement 12 / order-reconcile 12 | 2 件 24 例 | 过 |
| batch26 | compute-chain 12 / ecosystem-chain 12 / foundation-chain 8 | 3 件 32 例 | 过 |
| batch27 | audit-ledger 20 | 1 件 20 例 | 过 |
| batch28 | audit-chain 12 | 1 件 12 例 | 过 |
| batch29 | mother-chain 12 | 1 件 12 例 | 过 |
| batch30 | mother-wire1 12 / semantic1 10 | 2 件 22 例 | 过 |
| batch31 | mother-wire2 25 / semantic2 10 | 2 件 35 例 | 过 |
| batch32 | collect1 9 / ecosystem1 12 / pricing1 9 / service1 11 | 4 件 41 例 | 过 |
| batch33 | gateway3 10 / mother-wire3 11 / semantic3 10 | 3 件 31 例 | 过 |
| batch34 | collect2 10 / ecosystem2 12 / pricing2 12 / service2 12 | 4 件 46 例 | 过 |
| batch35 | mother-wire4 8 / semantic4 10 | 2 件 18 例 | 过 |
| batch36 | collect3 12 / ecosystem3 12 / pricing3 12 / service3 12 | 4 件 48 例 | 过 |
| batch37 | mother-wire5 7 / semantic5 10 | 2 件 17 例 | 过 |
| batch38 | collect4 12 / ecosystem4 12 / pricing4 12 / service4 10 | 4 件 46 例 | 过 |
| batch39 | mother-wire6 6 / semantic6 10 | 2 件 16 例 | 过 |
| batch40 | collect5 12 / ecosystem5 12 / pricing5 12 / service5 12 | 4 件 48 例 | 过 |

## 自检件 9 件复跑（无独立 test 文件，退出码全 0）

- `--self-test` 过：erp-core（batch6，rows=5）、erp-reconcile（batch7，anomalies_detected=3）、erp-token（batch8，cases=7）、erp-fund（batch9）、semantic-blind-rerun（batch4，合成夹具标注非盲）
- 直跑退出码 0（演示/空态诚实待补）：multi-search-verify（batch7）、guanshi-scorecard（batch6，空表 []）、guanshi-13f intake（batch8，无行待补不编分）、trading-shadow backtest（batch4，EMPTY_LEDGER 待补）

## 过程注记（诚实）

- 用例计数两处格式修正：batch7 intake-ledger 输出 `TEST_OK 6/6`、batch34 pricing2 输出逐行 ok + `12/12`，自动解析首版漏计（None），人工复跑核实 6 / 12 后计入；batch31 semantic2 输出无总数行，按 test 函数数 10 计（与其交付自报 10/10 全等），已标注口径。
- 无 test 文件的批次（batch1/2/3/5/10/11/18/19/23/24）实查 `test_*.py` 计数 0，为文档/线图/HTML 样机面，不在本次回归面；HTML 件（驾驶舱/ERP 屏等）未做浏览器验收，不冒充已验。
- batch41 同批兄弟线在制件（mother-wire7/semantic7 等）未纳入本跑，待其交付后下轮扩面并入，避免在制中误红/误绿。
- 本跑只验本地样机逻辑，未部署、未接生产总线；各器官待补（真鉴权/D1 预算/真语料/S·C 真值/开通时点保留域）不因回归全绿消失。

## 结论

样机面扩面无回归：798 用例 + 9 自检全过，旧面 386 例逐数守恒。可作 12:00 双账检查点指挥官席实物证据；判定过（本地样机面），生产面待补照旧。
