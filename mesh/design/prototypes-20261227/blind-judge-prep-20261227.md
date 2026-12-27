# 盲评判定准备 · blind40 判分闸完善（S1 · liudi-blind-judge-prep-s1-1227 · 2026-12-27 08:17 北京时间）

判定：**判分闸已完善并亲跑合成自测 16/16 过——答卷 sha 冻结→验密封 sha→才解封→R@1/R@5/MRR 分母恒 40，任一 sha 不符整轮作废拒判、密封不触碰。真密封未解封、未答题、未判真分，等指挥官答卷。** 不自销账，待指挥官验收。

- begin 登记 ack 2026-12-27 08:17:35、taken 08:17:36 北京时间，真延迟 32.91 秒，latency_unknown=false，开工行 08:17:37。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`dac4c540`（CMD435 batches1-3 prototypes pushed），与派单仓头一致，工作树脏 0。

## 完善内容（`wiki/scripts/blind_judge.py` 2,144B → 8,403B，sha256 `6f78b51a…38e`）

旧版只有纯判分函数 + 两文件直读入口（绕过密封校验）。新版强制顺序，逆序无入口：

1. **冻结答卷** `--freeze SHEET.json`：校验答卷形状后记录 sha256+字节+answered 数，冻结记录随信引用。重复 id、id 超出 1..40、ranked 非 list[str] 整单拒绝。
2. **验双 sha 后才解封** `--judge --sheet --freeze-sha --sealed --sealed-sha`：先复算答卷 sha（须等冻结值）、再复算密封件 sha（须等指挥官点名值 `77ab740a…babe`），两验全过才读密封内容；任一不符抛 VOID、exit 3、密封不触碰。
3. **判分口径不变且加硬**：分母恒 40（改分母拒）、密封答案须恰 ids 1..40（多/少/空拒）、缺答/空 ranked 算 miss 不剔分母、ranked 内重复项去重首胜、answered/missing 分开报、三数同报 R@1/R@5/MRR，判分结果带 sheet/sealed 双 sha 可复核。

## 亲跑真数（全合成，未碰真密封内容）

- `py_compile` 过；`--selftest` exit 0：`selftest ok pass=16 fail=0 R@1=0.5000 R@5=0.7500 MRR=0.6250 total=40 synthetic_only=true`（20 题 rank1 + 10 题 rank2 + 1 空答 + 9 缺答，与旧版合成数对版）。
- 16 项覆盖：hits1/hits5、三数、answered=30/missing=10、rank6 不入 R@5 但 MRR 计、ranked 去重、重复 id 拒、id=41 拒、密封非 40 拒、改分母拒、冻结记录、冻结→验→解封→判全链、冻结后改答卷拒、密封 sha 不符解封前拒。
- CLI 合成端到端（/tmp 合成答卷+合成密封，跑后已删）：`--freeze` 出记录 answered=40；`--judge` 全对 R@1=R@5=MRR=1.0；密封 sha 给错 → `VOID: sealed sha mismatch … round void, sealed untouched` exit 3。

## 真件状态（只核哈希，未读密封内容）

- 题面本地与远端 `mesh/design/semantic-blind40-20261226.md` 同 3,530B sha256 `415bfc91…e303`。
- 密封件本地与远端同 2,200B sha256 `77ab740a…babe`，与指挥官点名对版，未解封。
- 仓内 12-27 信件至 CMD435/LIUDI078，无指挥官答卷回传；08:50 敲指挥官核恢复时催答卷，答卷到后照本闸：先冻结记 sha 随信、验密封 sha、再解封判分，异席盲分与指挥官自测分开报，过门线待指挥官定版不预设。
- 旁证：triad all PASS（registry=2）；REFERENCE 24,699B 子弹头 grep 命中 1（08:00 窗覆盖后主席重落版，09:00 窗再核）。

边界：只完善判分脚本+合成自测，未解封真密封、未答题、未判真分、未发信、未推仓、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。不自销账，待指挥官验收。
