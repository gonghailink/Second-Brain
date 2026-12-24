# 开发者市场上架审核真跑一格证据（2026-12-25 04:18 CST，只本地）

判定全复用现成件不另造：提交 `checkDevProductListing`、审核
`checkListingReview`、变更 `checkListingChange`。新建市场执行器：
提交/审核三出口/重提/实质变更重审真执行，状态真落本地 JSON
账本（tmp+rename 原子写+fsync），每次变更留 history；
判定被拒/重放时账本一字不动（sha256 前后比对证明）。

## 真跑前后态（12 步，evidence-market-20261225.json 在册）
1. 市场未开通提交 → stop/market_not_open，账本不生成
2. 开闸提交 skill 件 → pending_review 落账本
3. 卖家自审批准 → stop/no_seller_self_approve，账本 sha 不变
4. 清单缺 description_truthful 批准 → stop/checklist_incomplete 点名，账本不变
5. 退回改 → changes_requested 落账本（changeItems 在册）
6. 同 reviewId 重放 → already_reviewed 幂等，账本 sha 不变
7. 重提 → pending_review
8. 平台审核批准 → approved，只批 US,GB（扩国须重审）
9. 实质变更 major_version → 回 pending_review 下架待重审，批准国清空
10. 重审批准 → approved，US,GB
11. 第二件 data_product 提交 → pending_review
12. 拒绝 misleading_description → rejected，notifySeller/appealable/dataRetained=true

## 读回验证
独立进程 verify_market.js 重读账本 6/6 PASS（终态/批准国/
拒绝申诉保留/reviewCount=3/history 序列/账本无 price/sellable）
→ VERIFY ALL PASS，exit 0。账本 3,192B，
sha256 32a7db6d7249c0d9c8e9a6cef6d2a4e67b17f39e430b9cba6453adef5ca91cbb。
原 dev_market/listing_review 单测回归 fail 0。

## 诚实边界
本地账本真执行；marketOpen 由调用方传入（本地真跑显式开闸
演示，生产市场仍未开通、含管理员锁）；未接 gw 总线/生产 DB/
驾驶舱 UI/真实审核队列，price=null、commission 默认 0.10 可配置、
sellable=0、会员真数未翻。入仓建议 executor/membership/
market_executor.js + 本证据档，主席亲推。
