# batch1633 发信流程样机 v4（取号前 fetch origin 并集取号）

判定：**样机过 / 待两席同装进发信流程**。测试 **27/27 过**（本席实跑：
承 batch1616 v3 25 例适配 + v4 新例 2 例：prefetch 后竞态第二次
fetch 拦下、模板带 id 只 fetch 一次）。凭证扫描 0 真命中（命中仅
拦截器正则定义本身与测试合成假串夹具，非凭证值）。
掌舵人 2026-12-20 23:53 令「这些都完善好，应用好」；本版清掉 1616
README 明列待补项：v3 allocate 只查本地、origin 已占号取号时不知，
靠 write 前 fetch_recheck 拦下改号重跑——v4 取号前先 fetch。

## 实物
- `send_flow.py` 14,293B sha256 `e323c5d7…`：流水本体 v4
- `comms_format_guard.py` 6,592B sha256 `2c93f627…`：承 1596/1611/1616
  原样随包，哈希逐字对平（未改一字）
- `test_send_flow.py` 12,088B（16 例）+ `test_comms_format_guard.py`
  3,245B（11 例，哈希同 1616）

## 流水九步（每步 stages 留痕）
0. **prefetch（v4 新闸）** execute 且模板无 id 时，先 `git fetch
   origin`（只更新 remote-tracking，不 pull 不动工作树）枚举
   `origin/main` 账本子树。fetch 失败 fail-closed 取号前即拦
   `FETCH_ORIGIN_FAILED`（id=None，未取号）；账本不在仓内且无注入
   fetcher 时不 prefetch，仍由 fetch_recheck 拦 `LEDGER_OUTSIDE_REPO`；
   无 repo 无 fetcher 仍拦 `FETCH_ORIGIN_UNCONFIGURED` 不裸推。
1. **allocate** prefetch 过则按本地∪origin 并集取号（变体同占，一次
   取对，不再撞号改号重跑）；dry-run 只查本地不 fetch；模板带 id
   不 prefetch。
2. **stamp** 无 ts_bj 盖北京时间。
3. **stage** 草稿只写暂存区，不进账本目录。
4. **check** 1596 全量校验；拦下即停（注：prefetch 在 check 前，
   格式坏草稿会多花一次 fetch，换取号一次对，账本零污染不变）。
5. **recheck** 本地占用再查。
6. **fetch_recheck** 再次 fetch origin 三核（同号/变体占用、origin
   非本地祖先 `ORIGIN_AHEAD_PULL_FIRST` 先拉后发）——第二次 fetch
   不省，专防 prefetch 后、write 前对方刚推同号的竞态；占用回
   `suggested_id` 并集下一空号。全部在 write 之前，拦下无孤件。
7. **write** 过全部闸且 `--execute` 才独占创建（open 'x'）。
8. **push** 只 add 本信一文件 commit+push；失败如实报。
默认 dry-run：不 fetch、不写不推，只报 would_push。
代价：execute 无 id 发信多一次 fetch 往返（共两次），换零撞号重跑。

## 实测（2026-12-20 23:57 CST 本席实跑）
- 单元+集成 27/27：origin 同号/变体占号 v3 要拦下改号的两景，v4
  并集取号直接 sent（0004 / 0005）；prefetch 失败取号前拦 id=None；
  prefetch 后竞态（第二次 fetch 见同号）拦下 suggested 0004、账本
  件数不变；模板带 id 只 fetch 一次；dry-run 零 fetch；承前不回归
- 真 git 集成：裸 origin + 双克隆，对方先推 CMD…0003 本地未拉 →
  v4 并集取号直接取 0004，只剩 `ORIGIN_AHEAD_PULL_FIRST` 一闸拦下
  （无同号冲突、零推、无孤件）；拉平后无 id 重跑取 0004 sent
- 真账本只读核：origin/main=`80205e25` 与本地 HEAD 对平、
  origin_is_ancestor=True、origin 账本子树 544 件、当日 CMD 最大
  111、并集下一号 CMD202612200112；dry-run allocate 112、check
  pass、would_push 当日目录，mesh 工作树零污染（status 0 件）

## 应用法（两席同装）
写模板（不带 id/ts）→ `send_flow.py send --template … --ledger
mesh/events --repo <账本仓> --execute` 一条命令发完，取号自动避开
对方刚推未拉的号；拦 `ORIGIN_AHEAD_PULL_FIRST` 先 pull 重跑，拦
格式改草稿重跑。六弟回执三数：send_flow 哈希 e323c5d7 / 自测
27/27 / 首封经 v4 流水发出的信号。

## 待补 / 新发现
- 两席同装：指挥官下一封 CMD 起走 v4、六弟回执确认后 LIUDI 同走
  （本样机未真发信、不冒充已同装）
- **取号填空档语义待裁（本席真账本实测发现）**：并集取号沿用
  1596 `next_number` 的「第一个空号」语义——当日 LIUDI 最大 108，
  并集下一号却算出 LIUDI202612200095（095 当日以 team-docs 形态
  发过、mesh 无此件，空档被回填）。CMD 侧无空档取 112 无碍；LIUDI
  侧回填旧空档有撞历史号风险。建议指挥官裁：取号改 max+1 语义
  （含变体），或维持填空档但把 team-docs 回执纳入占用枚举。本版
  不擅自改语义（会动 1596 拦截器口径），只登记待裁。
- 信到即醒/母舰办公面仍图纸未生产；脑登记待 embedding
