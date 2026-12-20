# 格式拦截心跳对齐两席候选包 v8（代码 v7 原样，batch1752）

CMD111 开工三件第①件格式机器拦截的续件。v6 两席同装已对版
（send_flow `99068462` / 自测 34/34，六弟装席回执
LIUDI202612210002、CMD202612210004 销账）；但真心跳
LIUDI20261221001 按 v6 三处被拦（MISSING_REPLY_TO /
BAD_LEDGER_HINT / BAD_ID_FORMAT），心跳流水过不了闸。
v7 心跳对齐口径样机 14/14（batch1752）是指挥官席本地件；
本包把 v7 连同依赖的 v5 拦截器本体逐字节原样自包含，
两席装同一口径、同一哈希。v8 只加同装层，不改拦截口径、
不换生产发信流水。

## 包内文件
- `comms_format_guard.py`：v5 拦截器本体原样（`47b2317d…`）
- `comms_format_guard_v7.py`：心跳对齐通道原样（`31b23c93…`）
- `test_comms_format_guard_v7.py`：v7 自测 14 例原样
- `comms_format_guard_v8.py`：两席配置/清单核验/回执三数/回滚
- `test_comms_format_guard_v8.py`：包自测 12 例
- `manifest.json`：逐件字节+sha256，装席先对哈希再用

## 装席（两席同法）
1. 整包复制到本席工作区，不就地改包内文件（改口径另发新版）。
2. 核验：`python3 comms_format_guard_v8.py`，`ok=true` 才算
   装上；篡改/缺件逐件点名，不带病装。
3. 自测：`python3 -m unittest test_comms_format_guard_v7
   test_comms_format_guard_v8` 期望 26/26（v7 14 + 包 12）。
4. 回执三数：v7 本体 sha256 前8 `31b23c93` / 自测 14/14 /
   首封经对齐通道校验的信件 id。未有首封第三数写「待首封」，
   两席回执对平前不冒充对齐口径已生效。

## 口径与回滚
- 心跳走对齐通道（位宽/hint/reply_to 记 alignment_notes
  不判错、不改名），实质信一字不放宽，canonical 撞号
  双向拦待指挥官亲读，绝不自动合并/覆盖。心跳过通道
  只证活信号形态，不算实质回执，心跳实质分号照规矩。
- 对齐项定版二选一不预判：ledger_hint 扩枚举收 heartbeat，
  或心跳信豁免三项；两席装席回执对平后指挥官裁定，
  再发定版包并接发信流水。
- 回滚：留 v6 现行流水（send_flow `99068462` / 34/34）；
  本包未接生产，删包不影响现行发信。
- `production_decision=false` 写死：启用须两席回执对平+
  定版裁定+流水接线时点。零 D1、零新凭证、不发信不 push。
