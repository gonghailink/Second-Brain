# 生产接通九（2026-12-22 实跑）

**真数明数：生产接通 8/20 → 9/20（junshi 军师接炼金 7 指标真实判定，只读）。九件 = health 接 D1 / collection 接注册表 / backup 接 R2 清单 / data-sale 接许可池 / audit 接账本 / collab 接账本信件 / brain-article 接 embedding+D1+导航 / chart 接账本逐时序列 / junshi 接炼金判定。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- junshi 骨架 `junshi-skeleton/junshi.py` 不动骨，国家层=八维；
- 适配器只读真实判定文件 `junshi-chain/metrics7-judgement-live.json`（as_of 2026-12-22，注册表 89 源/30 边/炼金 7 指标），逐指标作信号：source=指标 id、freshness=ops_status、color=color_out，带 sample_n 与货架指针；
- 军师不卖只卖数据：公共面 assess 当场拒绝；无信号只落待补，不拿空数下结论。

## 实跑结果（live-result.json）
- 信号 7/7：色 green3/yellow1/red3，新鲜度 fresh3/unknown3/stale1，判定 present1/present_degraded6，样本量合计 1,975；
- 国家层研判：红绿各 3 打平 → verdict 待补 / yellow（不硬凑结论）；
- 公共面拒绝「军师不卖：公共面拒绝，只卖数据」；空信号 verdict 待补；audit 2 条；
- test_adapter.py 6/6 PASS，可复跑 `python3 junshi_production_adapter.py`。

## 口径与边界
- 接通 = 真炼金判定信号进军师骨架跑通研判/权限/审计（数据面）；源文件 deployed=false、sellable_now=0 如实标注；
- 不是部署、不是 UI 上线、不是军师对外开卖、不是整枝；未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
