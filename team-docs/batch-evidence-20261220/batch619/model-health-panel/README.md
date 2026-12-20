# 模型健康面板（batch619/model-health-panel）

判定**样机过 / 未部署**，测试 **7/7 过**（本席实跑；batch607 契约回归
21/21 不破），凭证扫描 0。承掌舵人 19:51「大脑某个大模型断线了，我能不能
看得到」+ batch607 契约 `GET /v1/erp/models/health`（reserved）销账面板格。

## 实物

- `model_health_panel.py` 8,023B（sha256 `1573a1c2…cd53`）——import
  batch607 `validate_event`/`derive_model_status` 真器官，校验与红绿灯不重写
- `test_model_health_panel.py` 3,843B，7/7
- `sample-output.json` 3,829B 真跑；`panel.html` 1,698B 自包含零外链零脚本

## 机制（单测守）

- 模型注册表 = gw models 删除 notebooklm-bavi 后回读余 **5 行**；未知模型
  事件拒绝入账，不冒充在册。职责只写已定版口径（55B 裁判/观势筛选、
  embed 大脑嵌入、120B 图像），Mistral/Kimi 标「待登记」不编。
- 事件经 batch607 写校验（五账/证据/幂等键/降级断线必带 error_class/
  凭证字段拒），幂等键去重，拒绝逐件带原因不静默吞。
- 逐模型最近事件派生灯：绿=ok 且新鲜、黄=降级、红=断线、**灰=无探活
  或超 90 分钟过期（未知不冒充绿）**；带 last_probe/last_ok/error_class/
  probe_source/evidence/事故起点（末次 ok 后首个坏事件）/影响面。
- 汇总计数 + 告警列表（红黄灰入告警、绿不告警，冷却键
  model|light|error_class 去重）；排序红→黄→灰→绿，断线置顶。

## 真样例（2026-12-20 19:58 口径）

仅 embedding 有一手探活：batch591 19:37 HTTP400 DEGRADED →
**黄灯 1（degraded_capacity，影响：脑 append/update/recall 阻断）**；
余 4 模型无探活数据 → **灰灯 4**，绿 0 红 0。如实：面板逻辑已通，
但探活哨未接线，驾驶舱现在还看不到——灰灯多正是没接线的实证，
不拿样例数据冒充全绿。

## 待补

探活哨接线（gw 调用日志被动面 + 低频主动探针，embedding 每小时 1 次
口径不变）→ 单一写入口入 asset 账 → 本面板派生接管理员驾驶舱 ERP
面板截图验收；Mistral/Kimi 职责与影响面登记；灰灯告警是否只报偏差
（防噪）待六弟 ERP 完善意见（CMD080）一并裁；脑内登记待 embedding。
未部署、未建库、未接生产总线。
