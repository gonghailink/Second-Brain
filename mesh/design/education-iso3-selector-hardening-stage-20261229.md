# 教育 ISO3 选择器硬化 stage（2026-12-29 S2 真活，本地攒批交指挥官统一推）

判定：待补——映射核硬化超集已施工亲测，crosswalk 正本 JSON 本地仍无件（远端 243 行）、
真行喂入/XKX·CHI 去留/选择器带标字段待指挥官裁与推仓同轮；教育 OFF_RESERVED 不开通不部署不卖。
承 ISO3 映射 stage（2,804B）与带标接线 stage（3,041B）亲读核查。

## 亲核缺口（旧核 5,281B 实测代码面）
1. `iso_official` 非布尔脏值（如字符串 "false"）静默按官方码处理，XKX 非 ISO 标在脏数据下丢失、冒充 ISO。
2. 零来源国家（sources 全 false/缺失/非对象）照进选择器，无来源不具名。
3. 来源值非布尔（如 "yes"）静默当不在位；未知来源只记 defect、行仍进选择器。
4. 行/顶层未知字段（含声称 applied/sellable）静默放行。
5. 纯空白/首尾空白 name_zh 等字段通过 clean。
6. rows 数组元素 getter 在 for-of 访问时会被触发。

## stage 两件（`push-stage-s2-education-iso3-hardening/src/lib/`，目标主仓 `src/lib/`）
- `education-iso3-mapping-core.ts` 6,733B md5 `c0f7beae…`：硬化超集，**取代**
  `push-stage-s3-education-mapping` 同名核（5,281B），只推本版勿双推。
  修法：iso_official 存在必布尔否则 `dirty-iso-official` 拒行；sources 必纯对象、值必布尔、
  未知来源拒行；零来源 `no-source` 不进选择器；行/顶层未知字段具名拒；
  clean 拒首尾空白；rows 按下标描述符读、元素 getter 不触发。
  其余口径不变：聚合具名排除、UNICEF NC 恒阻断供数、UIS share-alike 隔离标、
  指标 14 码带映射、九科目恒灰 subject_gap、硬闸 OFF_RESERVED/sellable=0/price=null/
  purchasable=false/supply_ready=false 随判定回显。
- `education-iso3-mapping-core.test.ts` 2,997B md5 `4b1e5611…`：原 3 例更新
  （未知来源行改为拒行）+ 硬化 2 例（脏 iso_official/零来源/脏来源值/未知字段/空白
  全 fail-closed 只剩干净行；rows 元素 getter 命中 0）。

## 验证亲跑
临时落 sb434 `src/lib/` vitest **5/5 绿**；带标接线核同法复跑 **6/6 绿**（链未断）；
临时副本均已删无残留。未跑全量 tsc 不冒充全绿；合成行不冒充 crosswalk 真行/真裁定。
选择器正本 12,719B 本地在位未动，`SelectorCountry` 仍无 `non_iso_official` 字段（带标接线 stage 已具名）。

## 卡点/指挥官步
1. 推前远端重对齐（sb434 滞后勿整件覆盖），本硬化核取代 S3 映射核同批、crosswalk 正本同批核 243 行/三源 201。
2. 真行喂入回读国家/聚合/三源数与 XKX/CHI kind/来源；去留 A/B/C 指挥官裁（带标接线核已备）。
3. 裁 A 选择器加 `non_iso_official` 字段透传到面；学制映射仍缺，映射到不等于格子亮。
4. 教育开通/部署/售卖保留域不碰；CF 白天 12:00–20:00 指挥官操作。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
