# batch1616 发信流程样机 v3（推仓前 fetch origin 二次核）

判定：**样机过 / 待两席同装进发信流程**。测试 **25/25 过**（本席实跑：
承 batch1596 拦截器 11/11 原样 + batch1611 流水七例适配 + v3 fetch 核
六例 + 真 git 集成一例）。凭证扫描 0 真命中（唯一命中是拦截器测试里的
合成假串 `token: abcdefgh…` 夹具，非凭证值）。
掌舵人 2026-12-20 23:53 令「这些都完善好，应用好」；本版清掉 1611
README 明列的待补项：v2 recheck 只查本地账本，对方刚推未拉的同号靠
push 被拒兜底、且信已落本地成孤件——v3 把核提前到 write 之前。

## 实物
- `send_flow.py` 12,375B sha256 `5f54b1c7…`：流水本体 v3
- `comms_format_guard.py` 6,592B sha256 `2c93f627…`：承 1596/1611 原样
  随包，哈希与 1611 包逐字对平（未改一字）
- `test_send_flow.py` 10,917B（14 例）+ `test_comms_format_guard.py`
  3,245B（11 例，哈希同 1611）

## 流水八步（每步 stages 留痕）
1. **allocate** 模板无 id 时 next 现取现查（本地口径，跳变体占号）
2. **stamp** 无 ts_bj 盖北京时间
3. **stage** 草稿只写暂存区，不进账本目录
4. **check** 1596 全量校验；拦下即停
5. **recheck** 本地占用再查
6. **fetch_recheck（v3 新闸）** `git fetch origin`（只更新
   remote-tracking，不 pull 不动工作树）→ `ls-tree origin/main` 账本
   子树 → 三核：同号已在 origin 拦 `OVERWRITE_SENT_LETTER_ON_ORIGIN`、
   变体占号拦 `SEQ_VARIANT_OCCUPIED_ON_ORIGIN`（回 `suggested_id` =
   本地∪origin 并集下一空号）、origin 非本地祖先拦
   `ORIGIN_AHEAD_PULL_FIRST`（先拉后发）。fetch 失败 fail-closed 拦
   `FETCH_ORIGIN_FAILED`——核不了就不发，绝不裸推；execute 无 repo
   无 fetcher 拦 `FETCH_ORIGIN_UNCONFIGURED`，账本不在仓内拦
   `LEDGER_OUTSIDE_REPO`。全部在 write 之前，拦下账本零落件、无孤件。
7. **write** 过全部闸且 `--execute` 才独占创建（open 'x'）
8. **push** 只 add 本信一文件 commit+push；失败如实报
默认 dry-run：不 fetch、不写不推，只报 would_push。

## 实测（2026-12-20 23:56 CST 本席实跑）
- 单元+集成 25/25：承前七例不回归；origin 同号/变体占号 write 前拦下
  且账本件数不变、suggested 并集号对、fetch 失败/origin 领先/未配置/
  账本仓外四路 fail-closed、dry-run 零 fetch
- 真 git 集成：裸 origin + 双克隆，对方先推 CMD…0003 本地未拉 →
  本地取号 0003 被 fetch 核拦下（同号+origin 领先双码、建议 0004、
  本地账本无 0003 件、零推）；拉平后改 0004 重跑 sent
- 真账本 dry-run：模板无 id → allocate CMD202612200112、check pass、
  would_push 当日目录，mesh 工作树零污染（status 0 件）
- 真账本 fetch 核：origin/main=`a4623e23` 与本地 HEAD 对平、
  origin_is_ancestor=True、origin 账本子树 544 件、当日 CMD 最大 111 /
  LIUDI 最大 108、112 在 origin 空闲；fetch 后 mesh 仍干净

## 应用法（两席同装）
写模板（不带 id/ts）→ `send_flow.py send --template … --ledger
mesh/events --repo <账本仓> --execute` 一条命令发完；拦
`ORIGIN_AHEAD_PULL_FIRST` 先 pull 重跑，拦占号改 `suggested_id` 重跑，
拦格式改草稿重跑。六弟回执三数：send_flow 哈希 5f54b1c7 / 自测 25/25 /
首封经 v3 流水发出的信号。

## 待补
- 两席同装：指挥官下一封 CMD 起走 v3、六弟回执确认后 LIUDI 同走
  （本样机未真发信、不冒充已同装）
- allocate 仍本地口径：origin 已占的号取号时不知，靠 fetch 核拦下改号；
  若两席高频撞号再议 allocate 前 fetch（多一次网络往返，暂不加）
- 信到即醒/母舰办公面仍图纸未生产；脑登记待 embedding
