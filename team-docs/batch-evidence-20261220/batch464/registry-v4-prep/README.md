# 注册表 v4 备稿（batch464/registry-v4-prep）

判定**备稿过 / 正本切换待指挥官裁**。本件只备 patch 与候选册，不覆盖 v3 正本、不改消费者。

## 内容
- `registry-v4-patch.json`：新源 8、 新边 8、既有源状态更新 12、缺口 4。
- `source-registry-v4-candidate.json`：v3 严格超集候选，**82 源 / 25 边 / 炼金 7**，`registry2_audit.audit()` 实跑过。
- `test_registry_v4_prep.py`：6 项测试（计数/审计/新源唯一/超集/边端点/在制不入册）。

## 新源 8（均为 2026-12-20 真采落架）
unesco-uis（batch444 67,591行+452性别155,123行）、noaa-hurdat2（442，3,250+87,584行）、
noaa-ibtracs（446，4,023风暴，USA列源自NHC禁作独立互证）、eia-steo（439/447/453/459咽喉油流，
与PortWatch AIS船数双标禁互推、与IEA月面禁平均）、eurostat-macro（429，14,961行，与trade同机构分工）、
bis-cbpol/bis-eer/bis-credit-gap（430，12,541/41,344/4,501行，政策利率/有效汇率/信贷缺口各自分标）。

## 既有源更新 12
ecb（437首采106,623行，旧超时探针作废）、oecd（420）、who-gho（425/448）、usgs（427）、
unhcr（428）、noaa-climate（432）、ilo（433扩面440,582行）、un-population（435 WPP）、
imf-portwatch（414/424）、bis-tc（430）、un-comtrade（410/421 HS层）、usda（416/422油籽棉花）。

## 缺口（不冒充）
batch417/434/455/460/462/463 在制未交付不入册；目录卡入台账 5356d4c6 待 embedding 恢复；
FFPI 现行入口未恢复；v4 切换（消费者改指+计数测试69→82伴随改）待指挥官裁后另线执行。
