# 生产接通八（2026-12-22 实跑）

**真数明数：已实证生产接通 6/20 → 7/20（本件 chart SOCK-05/06 接今日真实协同账本信件逐时序列，只读）。本线按派单名「生产八」施工；并行第七件目录未见落地，落地后计 8/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- chart 骨架 `chart-skeleton/chart.py` 不动骨，add_source/render/trade 原样调用；
- 适配器只读今日 mesh 账本信件，按 ts_bj 逐时聚合真序列，母体基础源（platform 注册）喂骨架；
- 八维色+新鲜度必带：color=green、freshness=最新信 ts；只查看不交易。

## 实跑结果（live-result.json）
- 账本文件 218、解析入图 215、坏 ts 隔离 3（LIUDI016/017/018，如实标注不入图）；
- 双席 commander 124 / liudi 91；逐时 16 点（00–15 时），峰值 14 时 51 封；
- 折线 render ok（line，16 点，view_only）、柱图 render ok（bar，双席）；
- 拒绝实证 5：trade=view_only_no_trading、用户源无 key_ref 拒、母体源非平台拒、无新鲜度拒、无八维色拒；
- test_adapter.py 9/9 PASS，可复跑 `python3 chart_production_adapter.py`。

## 口径与边界
- 接通 = 真生产账本数据进骨架跑通注册/渲染/拒绝（数据面）；不是部署、不是 UI 上线、不是整枝；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
