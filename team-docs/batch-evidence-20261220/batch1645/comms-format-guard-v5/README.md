# batch1645 发信流水 v5（取号 max+1 不回填 + team-docs 占用枚举）

判定：**样机过 / 待两席同装进发信流程**。测试 **34/34 过**（本席实跑：
承 batch1633 v4 27 例适配 + v5 新例 7 例）。凭证扫描 0 真命中
（命中仅拦截器正则定义本身与测试合成假串夹具，非凭证值）。
掌舵人 2026-12-20 23:53 令「这些都完善好，应用好」；本版落
batch1633 README 明列待裁项，指挥官裁定：**取号 max+1、不回填
空档**（LIUDI095 教训）**+ team-docs 占用枚举**，双保险同装。

## 实物
- `send_flow.py` 17,488B sha256 `99068462…`：流水本体 v5
- `comms_format_guard.py` 9,196B sha256 `47b2317d…`：拦截器 v5
  （v4 为原样随包未改，本版首次动拦截器口径：next/occupied/validate）
- `test_send_flow.py` 15,621B（21 例）+ `test_comms_format_guard.py`
  4,763B（13 例）

## v5 两改（其余九步流水承 v4 不变）
1. **取号 max+1 不回填**：guard `next_number`/`max_plus_one` 与流水
   `suggested_next` 同口径——同席同日已占最大号 +1，空档永不回填。
   空档多是 team-docs 形态发过、mesh 无件的历史号，回填即撞历史
   （1633 实测：LIUDI 最大 108，旧「第一个空号」算出 095）。
   allocate（本地/并集）、竞态 suggested_id 全走 max+1。
2. **team-docs 占用枚举**：回执 md 首个非空行标题自报号
   （「# LIUDI202612200095 回执…」实物形态）与文件名变体同占一号；
   正文引用号（reply/承 CMD…）不占，免误伤。本地 `occupied(ledger,
   team_docs)`、validate 覆盖核、流水 recheck 全含；origin 侧
   `git_fetcher` 枚举 team-docs 子树并对 liudi-*/commander-* 回执
   md 逐件 `git show` 取首行标题（证据仓大目录不扫），prefetch
   并集与 fetch_recheck 同核。team_docs 路径推断：显式参数 >
   repo/team-docs > ledger 上两级/team-docs；CLI 加 `--team-docs`。
   注入 fetcher 兼容旧两参签名，三参版多收 team_docs_rel。

## 实测（2026-12-20 23:59 CST 本席实跑）
- 单元+集成 34/34：空档不回填（本地 001+变体002+010 → 取 011，
  旧语义回填 003）；本地 team-docs 标题 020 → 取 021（正文引用
  099 不占）；origin headings 030 → 并集取 031 sent；竞态
  suggested=max+1=011 不回填空档 003；模板带 team-docs 已占号
  check 拦 `SEQ_VARIANT_OCCUPIED`；承 v4 27 例不回归（取号期望
  按 max+1 适配 1 例）
- 真 git 集成扩例：对方 team-docs 回执标题自报 010 推 origin，
  本地拉平后取号 011 sent（空档 005–009 不回填）
- 真账本只读核：LIUDI 当日 max 108、下一号 **LIUDI202612200109**
  （095 已由 team-docs 回执 `cmd092-…-receipt-2026-12-20.md`
  标题枚举占位，旧语义的回填 095 彻底封死）；CMD max 111、
  下一号 CMD202612200112；mesh 工作树零污染

## 应用法（两席同装）
写模板（不带 id/ts）→ `send_flow.py send --template … --ledger
mesh/events --repo <账本仓> --execute` 一条命令发完，取号自动
max+1 避开 mesh/origin/team-docs 三面已占号；拦
`ORIGIN_AHEAD_PULL_FIRST` 先 pull 重跑，拦格式改草稿重跑。
六弟回执三数：send_flow 哈希 99068462 / 自测 34/34 / 首封经
v5 流水发出的信号。

## 待补
- 两席同装：指挥官下一封 CMD 起走 v5、六弟回执确认后 LIUDI 同走
  （本样机未真发信、不冒充已同装）
- 信到即醒/母舰办公面仍图纸未生产；脑登记待 embedding
