# 生产接通首件（2026-12-22 15:31 CST 实跑）

**真数：生产接通 0/20 → 1/20（健康骨架接真实 D1 数据面，只读）。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- 健康骨架 `health-skeleton/health.py` Health.check(team, metrics) 不动骨；
- 适配器 `health_production_adapter.py` 调既有 `d1_usage_check.py`（CF GraphQL d1AnalyticsAdaptiveGroups，与仪表盘同源；凭证进程内取用、值不输出不落盘）取当日 UTC 写/读总量，换算百分比喂骨架；
- embedding 状态取 embedding-probe hourly-log 末行 verdict 并标注其 checked_at（2026-12-22T07:38+08:00，非实时探活，不冒充）。

## 实跑结果（live-result.json）
- D1 写 4,818/100,000（4.82%）、读 744,161/5,000,000（14.88%），均远低于 70% 预警；
- 健康判定 alarms=["embedding_degraded"]、ok=false——唯一报警是已知 embedding 故障，D1 面健康；
- audit 留痕 1 条（team）。

## 验证
- test_adapter.py 2/2（解析样本对平、垃圾输入拒绝）；
- live 实跑 exit 0，结果落 live-result.json，可复跑：`python3 health_production_adapter.py`。

## 口径与边界
- 接通 = 真生产数据进骨架跑通判定（数据面首件）；不是部署、不是 UI 上线、不是整枝上线；
- 下一件候选同法：collection 骨架接注册表真数 / backup 骨架接 R2 清单（只读），逐件把 1/20 往上推；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
