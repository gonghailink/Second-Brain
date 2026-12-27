# 用量读数面排查（2026-12-27 09:24，S6）

判定：**根因查清——不是额度没了，是读数行换了语言格式**；修复补丁样机建成自测 8/8，未套用、未改台账，等主席/指挥官裁后单提交，10:02 格自然落账验恢复。

## 证据（亲核）
- 仓头 sb434 fetch 后 origin/main=`6c631048`（batch7 prototypes pushed），与派单仓头一致。
- 台账 `.usage-ledger.jsonl` 21 行、`.dual-ledger.jsonl` 19 行；extra 真读数末次 02:02:32（12.0%／剩余 273.0 亿），04:02／06:02／08:02 连续三格 null，free 三格均 100.0% 有数。
- 09:24 亲跑 `subscription-status status` 原文四行：
  - `The user does not have a subscription.`
  - `Usage: 100% of free weekly limit.`
  - `Weekly limit resets Dec 27 at 5:14 PM CST`
  - `Additional tokens: 12% used (27B tokens left)`
- 现行 `scripts/usage_meter.py`（9,274B，sha256 `ec0c468e…b3de`）第 32 行 extra 正则只认中文行「额外的使用额度: 已使用 X%（剩余 Y 亿个词元）」，对英文行失配 → 两字段 null；free 英文行正则本就英文，故 free 有数、extra null，症状逐字吻合。现行 parse() 对今日原文实测：free=100.0、extra=None、has_subscription=false。
- 格式切换时点：02:02 格仍中文行可读、04:02 格起 null，即切换发生在 02:02–04:02 之间（上游输出形态变更，本席未改脚本）。
- has_subscription=false 在 00:02／02:02 有数格同样为 false，不是 null 成因，排除。

## 修复补丁样机（未套用）
- `scripts/usage_meter_patch_proto.py` 2,271B，sha256 `0f740926…2df`；`parse_extra()` 双认中英两式，英文 B/M/K 换算亿（1B=10 亿）。
- 自测亲跑 `--selftest` **8/8**（中文两式、英文 B/M/K、无 extra 行、空串 fail-closed null）。
- 对今日原文实测：`(12.0, 270.0, 'en')`——extra 已用仍 12%，读数面恢复可读。
- **精度明标**：英文行只报整数 B，27B=270 亿是粗粒度，与旧 273.0 亿差 3 亿是显示粒度差、不是消耗真数；修复后首格 delta 跨格式须明标，不报「额外消耗 3 亿」。

## 套用纪律（等裁）
1. 主席/指挥官裁后，单提交改 `usage_meter.py` parse() extra 段为双认式（样机逻辑），自测随提交。
2. 不手动 snapshot/checkpoint 冒充格恢复；10:02 格自然落账，extra 非 null 才算恢复。
3. 台账旧三格 null 行不回填、不改写；delta 跨 null 窗与 02:02 末次真读数比并明标。
4. 若上游再切回中文行，双认式两边都接，不再单认。

## 边界
只读排查+样机，未套用补丁、未改 usage_meter.py 本体、未改台账、未手动 checkpoint、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。旁证 triad all PASS，REFERENCE 24,699B 子弹头 grep=1。
