# 接线收口四十（batch96 逐线补位线）

承 batch95 收口三十九（security35/pricing41 入总线，eco29 当时测试/README 未落盘未接），清此后已落盘未入总线真器官缺口，import 真器官不重写：

- `eco_service` 器官新增二十九层 12 动作（batch91 eco-service29：扫描复核监督不洗白 late、争议/升级/延期监督复核不转已核验 amount=None was_overdue 留痕、金额/交接复核监督不开通不接支付不自动排班/认领、收口包，base=收口三十八同一 eco28 全代同账）；
- `pricing` 器官新增四十二代 13 动作（batch96 pricing42：完成复核监督 late 不洗白、争议复核监督不转 confirmed、升级监督复核、SLA/延期/年度复核监督、复核监督包，review=收口三十九同一 pricing41 一本账，空登记面判待补、金额建议明标）。

**security36 主文件+测试已落盘、README 未落盘，本轮无 security 新层可接，`security36_wired=False` 诚实登记不冒充，待其交付下轮收口。**

身份只来自令牌、自报剥离；security 豁免前置闸、eco/pricing 先过闸（enforce 开无政策 fail-closed 而盘点/收口包报告面亦拦，测试实证）；秘钥扫描/幂等重放/熔断/审计链承收口一至三十九，恢复不走总线。cockpit 快照/治理/双账底稿非器官不入总线，盘点诚实登记。

测试：本线 6/6 过；收口三十九 6/6、eco-service29 12/12、pricing42 12/12 回归不破（均本席实跑）。

判定：样机接线收口过，未部署。待补：security36 落盘后接线、政策真值登记齐后 enforce 真接线验收、节律真挂载、S/C/费率与三指标真值（金额建议非定案，钱永不 AI 终裁）、争议金额定案真值与支付施工（保留域）、真排班表/通知通道/发布真通道/切换真执行、语义原文采集入层（真卡仍 0、long-en 与货架落点待裁）、cockpit 真数据线与截图验收、真 gw 传输与真鉴权、审计落账本/D1 预算、生产时点属掌舵人保留。
