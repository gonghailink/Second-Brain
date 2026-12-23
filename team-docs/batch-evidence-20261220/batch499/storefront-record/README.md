# 独立售卖站方式记录（掌舵人 18:24 令）

判定：**记录备稿+注册表政策过 / 入脑待补（embedding DEGRADED 阻断，不冒充已入脑）**。

## 落点裁定（指挥官定，掌舵人授权自选最合适）

不三处重复全文，防口径漂移：
1. **全文正本 →《数据炼金方式》91b7698e-8d57-44e2-ba53-b91ab3ee85fc**：售卖站是炼金「售」层外显面，卖什么/分层/许可闸/定价结构/上线闸全记此篇。稿 `append-91b7698e-alchemy-storefront.md` 3,652B。
2. **登记面 →《数据源总台账》5356d4c6-40a7-4399-9d97-977e98eae9fb**：只记逐源许可闸登记规则与已核清单。稿 `append-5356d4c6-ledger-license-gate.md` 1,229B。
3. **指针 →《生态接入三方契约》ffaeb44a**：一行指针指向炼金篇，三圈权限不变。稿 `append-ffaeb44a-ecosystem-pointer.md` 446B（全 UUID 入脑前以台账/树图复核）。

## 注册表政策已落正本（回读验过）

`batch485/registry-v5-switch/source-registry-v5.json` 225,329B→**255,663B**，sha256 `d8337526…`→`c430fca6…`，快照 `backup-pre-merge/` 可回滚，乐观锁合并无并行覆盖。
- 顶层 `storefront_policy`：出处链（18:22 问→18:24 令）、三落点、batch497 设计指针、完整政策（隔离/三圈/许可闸/定价接口/上线五闸），状态 method_recorded_not_deployed_no_price_no_payment。
- 逐源 `license_gate` 82/82：已核可进付费面带署名 7 源（wb-ids CC BY 4.0；fao+五子源 CC BY）；eu-sanctions 未落架 false；其余 74 源 unknown/false fail-closed，只进免费目录。
- 审计 82/25/7 过；回归 registry2 8/8、v5-switch 4/4 全绿；凭证扫描 0。

## 入脑待补

embedding 仍 DEGRADED（16:47 定案，等恢复不用 CF），append 未重试免烧 D1。三稿恢复后指挥官亲自 append+回读字数/命中词，与 batch256/481 稿同批验收；未回读不算入脑完工。未部署、未定金额、未接支付，施工时点保留域。
