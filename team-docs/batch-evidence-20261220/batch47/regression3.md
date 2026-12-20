# 回归扩面二（batch47 第3线）

一手实跑 2026-12-20 12:01 CST，本机 python3 逐件自身目录直跑，batch1–46 全部 `test_*.py`（剔 __pycache__）。

## 判定：过

- **82/82 件全绿（退出码 0），合计 925 用例，零红零超时，总耗时约 13.4 秒。**
- 对账：扩面一（batch41 regression2）batch4–40 共 70 件/798 例；本轮新增面 batch41–46 共 12 件/127 例（41:16、42:46、43:18、44:8、45:24、46:15）；70+12=82 件、798+127=925 例，逐数对平，旧面无回归。
- batch1/2/3/5/10/11/18/19/23/24 无 test_*.py（文档/HTML 面，不在回归面；HTML 未做浏览器截图验收，不冒充）。batch47 在制件未纳入，下轮并入。
- 口径注记：dual-auth-token 22、wave2-switch 18、wave3-govern 37、audit-ledger 20 四件输出为 `N passed, 0 failed`，自动解析漏计后人工复跑核实计入；semantic2 按 test 函数数 10 计（与自报 10/10 全等）。自检脚本（erp-core 等 9 件）承扩面一 9/9，本轮未重跑不冒充。

## 逐批表（件/例/绿）

| 批 | 件 | 例 | 绿 |
|---|---|---|---|
| batch4 | 1 | 9 | 1 |
| batch6 | 2 | 19 | 2 |
| batch7 | 2 | 10 | 2 |
| batch8 | 1 | 6 | 1 |
| batch9 | 1 | 7 | 1 |
| batch12 | 2 | 20 | 2 |
| batch13 | 3 | 27 | 3 |
| batch14 | 5 | 44 | 5 |
| batch15 | 4 | 52 | 4 |
| batch16 | 1 | 9 | 1 |
| batch17 | 1 | 10 | 1 |
| batch20 | 1 | 16 | 1 |
| batch21 | 1 | 18 | 1 |
| batch22 | 4 | 83 | 4 |
| batch25 | 2 | 24 | 2 |
| batch26 | 3 | 32 | 3 |
| batch27 | 1 | 20 | 1 |
| batch28 | 1 | 12 | 1 |
| batch29 | 1 | 12 | 1 |
| batch30 | 2 | 22 | 2 |
| batch31 | 2 | 35 | 2 |
| batch32 | 4 | 41 | 4 |
| batch33 | 3 | 31 | 3 |
| batch34 | 4 | 46 | 4 |
| batch35 | 2 | 18 | 2 |
| batch36 | 4 | 48 | 4 |
| batch37 | 2 | 17 | 2 |
| batch38 | 4 | 46 | 4 |
| batch39 | 2 | 16 | 2 |
| batch40 | 4 | 48 | 4 |
| batch41 | 2 | 16 | 2 |
| batch42 | 4 | 46 | 4 |
| batch43 | 2 | 18 | 2 |
| batch44 | 1 | 8 | 1 |
| batch45 | 2 | 24 | 2 |
| batch46 | 1 | 15 | 1 |

## 新增面明细（batch41–46）

- batch41/mother-wire7/test_mother_wire7.py：6 例，退出码 0
- batch41/semantic7/test_semantic7.py：10 例，退出码 0
- batch42/collect6/test_collect6.py：12 例，退出码 0
- batch42/ecosystem6/test_ecosystem6.py：12 例，退出码 0
- batch42/pricing6/test_pricing6.py：10 例，退出码 0
- batch42/service6/test_service_ops6.py：12 例，退出码 0
- batch43/mother-wire8/test_mother_wire8.py：6 例，退出码 0
- batch43/semantic8/test_semantic8.py：12 例，退出码 0
- batch44/wire-close1/test_wire_close1.py：8 例，退出码 0
- batch45/eco-service1/test_eco_service1.py：12 例，退出码 0
- batch45/pricing7/test_pricing7.py：12 例，退出码 0
- batch46/security1/test_security1.py：15 例，退出码 0

未部署未接生产总线；各器官待补不因全绿消失。可作 14:00 双账检查点实物证据。
