# 生产接通十七（2026-12-22 实跑）

**真数明数：本线按派单名「生产十七」施工，ERP SOCK-12 工单骨架接今日真实协同账本信件，只读。此前已实证落地 15 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/notification/guanshi/admin-superset/semantic/developer-ecosystem/membership-switch），本件落地计 16/20；并行第十件 sovereignty live-result 已出但交付 MD 未落，不计，落地后计 17/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
ERP 骨架不动骨，默认半自动档；适配器只读 `mesh/events/2026/12/22/*.json`，CMD 信=指挥官派单（承办六弟）、LIUDI 信=回执工单（承办指挥官），逐封建工单并派单。标题含保留域关键词（付款/删除/部署/凭证/对外）标 reserved action，半自动永不自动推进。不写账本、不真执行任何工单动作（executed_actions=0）。

## 实跑明数
- 信件 219 封全解析（commander 124 / liudi 95），parse_errors 0，工单 219
- internal 209 → 半自动派单即自动推进 awaiting_approval 209/209
- reserved 10（deploy 9 / payment 1）→ 全部停 in_progress 待人批 10/10，零自动
- audit 647 条；负测 4/4：保留域半自动 held、自批拒绝、改档仅管理员、全自动档保留域仍 held
- 测试 PASS 10/10，可复跑 `python3 erp_production_adapter.py`

## 诚实边界
接通=真账本信件进骨架跑通建单/派单/半自动推进/保留域闸（数据面半枝），不是部署、不是 UI 上线、不是工单真执行、不是整枝；信件数随账本增长。未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
