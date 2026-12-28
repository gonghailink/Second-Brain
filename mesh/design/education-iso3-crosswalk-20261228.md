# 教育 ISO3 三源对照表（CMD018 缺口2 · slot S4）

> 状态：本地施工件，探针代码表复跑生成，未入库未部署。硬闸：`sellable=0`、`charging=false`、`price=null`、三锁 0/19。
> 正本：`mesh/design/education-p0-global-coverage-20261228.md` §4/§7.4。机器版同名 `.json`（243 行全表）。

## 分母（分源具名，不混）
- World Bank 真实经济体 **217** + 聚合 79【api.worldbank.org/v2/country 2026-12-28 复跑】
- UNESCO UIS NATIONAL **241** + REGIONAL 226【api.uis.unesco.org/definitions/geounits 同日复跑】
- UNICEF 样本流 REF_AREA 303 = 三字母 **206** + 聚合 97【ED_ROFST_L1_UIS_MOD 2020–25 样本同日复跑，1814 行与正本一致】

## 交集实数
- 三源全有 **201**；并集 **243**。
- 世行有、UIS 无（2）：CHI(Channel Islands)、XKX(Kosovo)
- UIS 有、世行无（26，多为领地）：AIA(Anguilla)、ALA(Åland Islands)、ANT(Netherlands Antilles)、BLM(Saint-Barthélemy)、COK(Cook Islands)、ESH(Western Sahara)、FLK(Falkland Islands (Malvinas))、GGY(Guernsey)、GLP(Guadeloupe)、GUF(French Guiana)、JEY(Jersey)、MSR(Montserrat)、MTQ(Martinique)、MYT(Mayotte)、NFK(Norfolk Island)、NIU(Niue)、PCN(Pitcairn)、REU(Réunion)、SHN(Saint Helena)、SJM(Svalbard and Jan Mayen Islands)、SPM(Saint Pierre and Miquelon)、TKL(Tokelau)、VAT(Holy See)、WLF(Wallis and Futuna Islands)、XDN(Sudan (pre-secession))、ZZA(Channel Islands)
- 世行有、UNICEF 样本无（16）：ASM(American Samoa)、CHI(Channel Islands)、FRO(Faeroe Islands)、GIB(Gibraltar)、GRL(Greenland)、GUM(Guam)、IMN(Isle of Man)、KWT(Kuwait)、MAF(Saint-Martin (French part))、MNP(Northern Mariana Islands)、NCL(New Caledonia)、PRI(Puerto Rico)、PYF(French Polynesia)、SOM(Somalia)、VIR(United States Virgin Islands)、XKX(Kosovo)
- UNICEF 样本有、世行无（5）：AIA(Anguilla)、COK(Cook Islands)、MSR(Montserrat)、NIU(Niue)、TKL(Tokelau)
- UIS 有、UNICEF 样本无 35；UNICEF 样本三字母全部 ⊆ UIS（样本外 0）——与正本「UNICEF 转发 UIS、不双算」一致。

## 差异裁定（具名）
1. **XKX 科索沃**：世行码 XKX，UIS NATIONAL 与 UNICEF 样本均无。`geo_code=XKX` 单列，不并入 SRB，不垫 UIS/UNICEF 值。
2. **CHI 海峡群岛**：世行合一码 CHI；UIS 拆 GGY 根西 + JEY 泽西。贴标签时 CHI 不拆分摊，UIS 面用 GGY/JEY 原码。
3. **领地**：UIS 独有 26 码多为领地/小岛（AIA ALA BLM COK FLK GLP GUF MSR MTQ MYT NFK NIU PCN REU SHN SJM SPM TKL VAT WLF 等），进国家计数须标 `territory=true`，会员面国家选择器默认只显主权+世行 217 面，领地单列。
4. **旧码/特殊码**：ANT 荷属安的列斯（UIS 旧码）、XDN、ZZA 仅 UIS 有，照录原名，不映射现行 ISO。
5. **聚合单列不进国家计数**：世行 79、UIS REGIONAL 226、UNICEF 97（AU_/SDGRC_ 等前缀），`geo_code` 统一 ISO3 后聚合走 `aggregate` 命名空间。
6. UNICEF 206 是**样本分母非全仓分母**（正本 §4），对照表列名 `unicef_sample`，不冒充 UNICEF 全覆盖。

## 全表
243 行并集逐码三源有无见机器版 JSON `rows`（iso3/name/worldbank/uis/unicef_sample）。
