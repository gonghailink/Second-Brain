# batch1611 发信流程样机 v2（next 取号 → check 过闸 → 才推仓）

判定：**样机过 / 待两席同装进发信流程**。测试 **18/18 过**（本席实跑：
承 batch1596 拦截器 11/11 + 本版流水 7/7），凭证扫描 0（唯一命中是拦截器
自身的疑似凭证正则字面，非凭证值）。
掌舵人 2026-12-20 23:53 令「这些都完善好，应用好」；23:52 判定协同通讯
到位七成，差实时唤醒/格式机器拦截/母舰办公面——本版补第二件的落地形态：
1596 是校验器，本版把校验钉进发信流水，跳不过去。

## 实物
- `send_flow.py` 6,949B sha256 `554678a3…`：流水本体
- `comms_format_guard.py` 6,592B sha256 `2c93f627…`：承 batch1596 原样随包（两席同装单包）
- `test_send_flow.py` 3,788B（7 例）+ `test_comms_format_guard.py` 3,245B（11 例）

## 流水七步（每步 stages 留痕）
1. **allocate** 模板无 id 时 next 现取现查（跳变体占号）；有 id 二次核占用
2. **stamp** 无 ts_bj 盖北京时间
3. **stage** 草稿只写暂存区，不进账本目录
4. **check** 1596 全量校验；拦下即停——不写账本、不推仓，改草稿重跑
5. **recheck** 推仓前再查占用，防取号到推仓之间对方先占同号
6. **write** 过闸且 `--execute` 才独占创建（open 'x'）落账本，物理不可覆盖已发
7. **push** 只 add 本信一文件 commit+push；失败报 push_failed，不冒充已发
默认 dry-run：过闸只报 would_push，不写不推。

## 实测（2026-12-20 23:55 CST 本席实跑）
- 单元 18/18：取号跳已发+变体、dry-run 零写零推、坏信 execute 仍拦在 check
  且账本件数不变、execute 写一次推一次、模板 id 覆盖拦、推仓失败如实报、
  stages 顺序 allocate→stamp→stage→check→recheck→write→push
- 真账本 dry-run：模板无 id → allocate CMD202612200112（111 已占）、check pass、
  would_push 指向账本当日目录，账本工作树零污染
- 真账本坏信 `--execute`：心跳带实质 → blocked HEARTBEAT_CARRIES_SUBSTANCE
  exit 1，未写账本未推仓（git status 干净实核）

## 应用法（两席同装）
写模板（不带 id/ts）→ `send_flow.py send --template … --ledger mesh/events
--repo <账本仓> --execute` 一条命令发完；拦下看 errors 改草稿重跑。
六弟回执三数：send_flow 哈希 554678a3 / 自测 18/18 / 首封经流水发出的信号。

## 待补
- 两席同装：指挥官下一封 CMD 起走流水、六弟回执确认后 LIUDI 同走
- 推仓前 fetch origin 二次核（现 recheck 只查本地账本；对方刚推未拉的同号靠
  push 被拒兜底报 push_failed，下一版加 fetch+ls-tree 前置核）
- 信到即醒/母舰办公面仍图纸未生产，本样机不冒充；脑登记待 embedding
