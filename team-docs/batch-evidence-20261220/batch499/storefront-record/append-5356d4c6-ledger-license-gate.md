
## 售卖许可闸登记面（2026-12-20，承《数据炼金方式》独立售卖站节）

独立数据接口售卖站方式全文记《数据炼金方式》91b7698e，本台账只记逐源许可闸登记面，不重复全文。规则：每源入付费面之前必须填满 license_id/commercial_use/raw_redistribution/derived_commercial/attribution_required/share_alike/paid_api_eligible/review_date，未知默认禁止付费（fail-closed）；衍生指标按最严组件走，任一组件禁商用则剔除重算或整指标降免费面。

注册表正本（v5，82 源）已落 storefront_policy + 逐源 license_gate（batch499 合并，审计 82/25/7 过）：已核可进付费面带署名——wb-ids（CC BY 4.0）、fao 及五子源 fao-production/fao-trade/fao-producer-price/fao-cpi/fao-deflator（CC BY）；eu-sanctions 未落架（EU Login 墙）paid_api_eligible=false 不卖不预售；WHO HIDR（CC BY-NC-SA 3.0 IGO，非商业）付费面默认排除，记于政策 examples，who-gho 本体许可另核不混标；其余源 license_id=unknown、paid_api_eligible=false，只进免费目录，逐源核官方条款后改闸并填 review_date。许可审计全量完成是售卖站上线前置闸之一。
