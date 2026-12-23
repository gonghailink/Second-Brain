# 模型探活哨接线（batch666/model-probe-wire）

判定**接线样机过 / 未部署**，测试 **10/10 过**（本席实跑；batch619 回归
7/7、batch607 回归 21/21 不破），凭证扫描 0。承 batch619 待补「探活哨
接线（gw 调用日志被动面 + 低频主动探针）」+ batch654 实时缺口②
「模型探活哨未接线（灰4黄1）」+ 掌舵人 19:51「大模型断线能不能看得到」。

## 实物

- `model_probe_wire.py` 12,660B（sha256 `2818ad9e…e18c7`）——分类/迁移/
  冷却/预算闸/被动聚合/探针文件接线/刷新计划，import batch619 面板与
  batch607 契约真器官，红绿灯派生与事件校验不重写
- `test_model_probe_wire.py` 5,868B，10/10
- `sample-output.json` 5,292B 真跑（真文件 batch631 探针结果接入）

## 接线形态

被动面 gw 调用日志行 / 主动探针结果 → 本件分类+迁移 → batch607 单一
幂等写入口事件（asset 账 `model:<id>`）→ batch619 `panel()` 派生灯。

- 分类矩阵：2xx=ok；400+DEGRADED=degraded/degraded_capacity；
  429=degraded/rate_limit；401/403=down/auth；404=down/not_found；
  单次 5xx/超时只降级、连续 ≥3 次才 down（防抖动误红）。
- 迁移语义：ok 且前态黄/红=`model_recovered`，否则 `model_probe_ok`；
  迁移永不被冷却抑制；同类重复信号 refresh 窗内抑制（被动日志再密
  只刷一笔），到刷新点放行防变灰（stale 90 分钟，batch607）。
- 写预算：刷新节律 embedding 60min（24/日）+55B 75min（20/日）+
  其余 80min（各 18/日）= 上限 **98 行/日 ≤ batch640 模型哨子预算
  100/日**；`budget_gate` 80% 预警、100% 停刷新但断线/恢复迁移优先保。
- 刷新计划带确定性抖动 0–9 分钟防五模型同刻齐刷；无信号模型明标
  `grey_risk`，不编探活。

## 诚实边界（不冒充绿）

- 本件不持有不读取凭证；主动探针传输由 gw 总线调用方注入，本件只
  消费结果。唯一形状已验证的主动探针 = embedding（每小时 1 次，
  恢复判据 HTTP200 且 dim=1536，部分维度只判降级）。
- 其余 4 模型主动探针形状未验证（55B 推理模型小 max_tokens 空转、
  120B 图像面、Mistral/Kimi 职责待登记），一律**被动优先**：无被动
  信号就灰；目录在册（GET /models 200）是弱信号，`classify_http(None)`
  判 weak 不产生事件，绝不冒充推理可用。
- 被动行带凭证字段整行拒收；未知模型拒收；构造事件即过 batch607
  `validate_event`，不过契约不许出门。

## 真跑（2026-12-20 20:22 口径）

真文件 `batch631/embedding-probe3/probe-result.json`（20:08 实测
embeddings HTTP400 DEGRADED）接入 → `model_degraded /
degraded_capacity` 事件 → 面板 **黄 1 灰 4 绿 0 红 0**，与 batch619
样例同口径但证据更新至 20:08 一手探活。余 4 模型无被动日志样本，
保持灰——灰多正是被动面未接 gw 日志出口的实证。

## 待补

gw 调用日志出口对版（字段/窗口/脱敏）后以 `ingest_passive_rows` 接
被动面，灰灯才有望转绿；55B/120B/Mistral/Kimi 主动探针形状逐个
验证登记后才开 active；事件入 asset 账单一写入口与五灯推送订阅
（batch654 灯变 <10s）待 F2 建库/F3 接线（保留域）；Mistral/Kimi
职责影响面登记；脑登记待 embedding 恢复。未部署、未建库、未接
生产总线、未新增任何主动探活调用。
