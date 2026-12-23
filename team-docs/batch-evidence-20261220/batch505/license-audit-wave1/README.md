# batch505 82源许可审计第一波

判定：**第一波过（38源核完）/ 付费上架待条件落地+指挥官裁合并**。测试 6/6 过（本席实跑）。未改注册表正本、未部署、未接支付。条款研究非法律意见。

## 范围与口径
- 第一波 38 源 = 炼金七指标组件 + 高价值已采/开放源；加此前已知 8（wb-ids、fao 六件、eu-sanctions 未落架）= **46/82 已审**，余 36 源第二波（imf-gdd/wto/iea/opec/iaea-pris/unctad/imo/iata/caac/adsb/mot-cn/scfi/wfp/pboc/safe/rbi/shfe-lme/nbim/eastmoney-coingecko-forbes/stats-cn/who-outbreak/ecmwf/wmo/wipo/itu/unido/ccma-caam/iea-critical-minerals/gov-policy-cn/semantic-legal/wayback/sem 五件）。
- fail-closed：`conditional` 在注册表补丁里 `paid_api_eligible=false`，条件实现并留证后才升 true；衍生指标按最严组件。

## 结果（38源）
- **yes 12**：usda、ofac、un-population(CC BY 3.0 IGO)、ust-fiscal、eia、cftc、bls-bea、noaa-nws、noaa-hurdat2、usgs、unhcr(CC BY 4.0)、ons-uk(OGL 3.0)。多为美国联邦公共领域，署名/非背书/第三方排除为例行条件。
- **conditional 14**：un-comtrade（仅实质衍生，原始 API 须付费分发安排）、ilo（2023-05-03 后未另标 CC BY 4.0）、wb-wdi（指标级 CC BY 闸）、tic（无明示条款待确认）、eia-steo（第三方价格输入排除）、sec-edgar（第三方附件排除）、ecb（付费前+每次访问告知免费来源）、eurostat-trade/macro（geo/申报国过滤）、oecd（逐 dataflow 核第三方，数据非 CC BY）、noaa-climate（美/CC0 子集，WMO Res40 全球站禁商用再出口）、noaa-ibtracs（版本元数据留档）、unesco-uis（CC BY-SA，衍生须同许可）、frankfurter（仅 blended 或 provider 白名单）。
- **no 12**：imf-weo、imf-portwatch（商用须 IMF 事先许可）、customs-cn（无开放许可）、un-sc-sanctions（非商用条款）、fred（不得作付费再分发上游，绕回原源）、bis 五源（纳入商业产品不得导致额外收费，付费售卖须书面许可或免费层重构）、who-gho（公共卫生目的、禁售）、irena（非商用）。

## 炼金七指标可售性（最严组件）
- **yes 1/7**：粮食覆盖（usda+fao）。
- conditional 1/7：人口×就业（un-population+ilo 条件）。
- **no 5/7**：债务集中（IMF）、贸易镜像（海关无许可）、制裁暴露（UN/EU）、航道×粮食（PortWatch）、债务×制裁（UN）。
- 含义：独立售卖站首发商品不能照搬七指标全集；先卖粮食+公共领域源衍生面，其余走许可申请（IMF/UN/BIS）或换组件/免费层引流，定价与上架清单须按本表重排。

## 实物
- `license-audit-wave1.json` 逐源 license_id/商用/原始再分发/衍生商用/署名/share-alike/verdict/证据URL/条件/review_date。
- `registry-license-patch-wave1.json` 注册表 license_gate 补丁提案（未合并正本，待指挥官裁；合并时乐观锁验 base）。
- `test_license_audit_wave1.py` 6/6。

## 待补
第二波 36 源；conditional 条件逐项落地留证（ECB 告知面、Eurostat 过滤、WDI/ILO 闸、Comtrade 衍生证明）；IMF/UN/BIS 许可申请与否属保留域；法律审核；目录卡入台账待 embedding 恢复。
