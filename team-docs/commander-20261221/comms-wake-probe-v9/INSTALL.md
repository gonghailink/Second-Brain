# 信到即醒冷档60两席候选包 v9（代码 v8 原样，batch1705）

CMD202612200111 开工三件第②件信到即醒。v8 冷档60接整合链
13/13（第一封平均 68.46→31.81s、探询 +4.5%）是指挥官席本地
样机；本包把 v4–v8 依赖链整包自包含，两席装同一口径、同一
哈希。代码逐字节原样（哈希见 `manifest.json`），v9 只加同装层。

## 包内文件
- `bundle/batch1627|1655|1663|1687|1705/…`：v4/v5/v6/v7/v8
  代码 + v8 自测，目录镜像 batch 路径保相对加载，整包可拷
- `comms_wake_probe_v9.py`：两席配置/清单核验/回执三数/回滚
- `test_comms_wake_probe_v9.py`：包自测 12 例
- `manifest.json`：逐件字节+sha256，装席先对哈希再用

## 装席（两席同法）
1. 整包复制到本席工作区，不就地改包内文件（改口径另发新版）。
2. 核验：`python3 comms_wake_probe_v9.py`，`verify.ok=true`
   且 verdict 为 ok 才算装上；篡改/缺件逐件点名，不带病装。
3. 自测：`python3 -m unittest test_comms_wake_probe_v9` 期望
   12/12；再跑 bundle 内 v8 自测期望 13/13。
4. 回执三数：v8 本体 sha256 前8 `abcb81dd` / 自测 13/13 /
   本席冷档60+相位（commander 9s、liudi 6s，错峰不齐秒）。
   未装第三数写「待装」，两席回执对平前不冒充同装生效。

## 口径与回滚
- 两席同冷60/热10/温30；日探询预算 20,000 是占位模型值，
  非实测限流。冷档只许 60/120，非法档位拒绝。
- 回滚：`rollback_config(seat)` 生成冷120基线（v6 现行）；
  状态档 cold_s 冲突由 v8 明标 `cold_s_mismatch` 不静默改档。
- 启用生产恒拒：须真实限流实测校准+指挥官裁定+F3 时点；
  `production_decision=false`、`realtime_claim=false` 写死。
  现行仍信即门铃 2 分钟轮询，冷60只是后备链候选档位。
