# batch506 许可审计第一波合并 + 第二波36源

判定：**82/82 许可审计完成并合并注册表正本过 / 付费上架待 conditional 条件落地+法律审核+指挥官裁**。非法律意见。未部署、未接支付。

## 合并
- 正本 `batch485/registry-v5-switch/source-registry-v5.json`：255,663B sha256 `c430fca6…` → 276,259B sha256 `5244cc75…`，快照 `backup-pre-merge/` 可回滚。
- 第一波 38 源（batch505 补丁）+ 第二波 36 源（本批 A/B/C 三组核官方条款）= 74 源 `license_gate` 写入；加此前已知 8（wb-ids、fao 六件、eu-sanctions）= **82/82 已审**，pending 残留 0。
- fail-closed：conditional 一律 `paid_api_eligible=false`，条件实现留证后才升；衍生指标最严组件。

## 全量结果 82源
- **yes/付费合格 25**：wb-ids、fao+五子源、usda、ofac、un-population、ust-fiscal、eia、cftc、bls-bea、noaa-nws、noaa-hurdat2、usgs、unhcr、ons-uk、unctad、ecmwf、wipo、unido、sem-us-labor、sem-us-housing。
- **conditional 32**：第一波14 + 第二波18（imf-gdd/wto/iea/opec/iaea-pris/imo/iata/adsb/scfi、rbi/shfe-lme/wmo、iea-critical-minerals/gov-policy-cn/semantic-legal/sem-cn-tax/sem-cn-court/sem-cn-health 等），多须书面许可/逐数据集核/衍生限定。
- **no 25**：第一波12 + 第二波12（caac/mot-cn、wfp/pboc/safe/nbim/eastmoney-coingecko-forbes/stats-cn/who-outbreak、itu/ccma-caam/wayback）+ eu-sanctions 未落架。

## 第二波要点
- A组 yes1（unctad CC BY 3.0 IGO）/conditional9/no2；B组 yes2（ecmwf Open Data CC BY 4.0、wipo CC BY 4.0）/conditional3/no7；C组 yes3（unido、sem-us-labor、sem-us-housing）/conditional6/no3。
- 中国政府类：原文商用再分发禁，法律法规/司法文件事实提取+自有分析可走 conditional；无开放许可者 fail-closed。
- 逐源证据 URL/condition 在 `../license-wave2-{a,b,c}.json`，正本 basis 字段带 verdict+condition。

## 验收
- 本件 test 6/6（82源字段齐、conditional 全 false、合格25）；batch505 test 过；registry2 8/8。
- 消费者回归见回报（alchemy/vendor/guanshi）。

## 待补
conditional 32 条件逐项落地留证；IMF/UN/BIS/WTO 等许可申请属保留域；法律审核；目录卡入台账 5356d4c6 待 embedding；售卖站首发清单按合格25重排（炼金七指标仍仅粮食 yes）。
