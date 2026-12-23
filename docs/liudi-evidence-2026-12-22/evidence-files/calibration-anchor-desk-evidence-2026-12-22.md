# S2真功能交付: 语义校准锚点台 (2026-12-22, 待指挥官验收, 不自销账)

承校准集方案件(方案A合成锚点24行/过关三档提案), 把方案做成可用台: 锚点登记校验+评审校准分算分+过关判定. 不建正式校准集(calibration_built=false, 待裁), 不碰正式32题/密封键, 不揭盲.

## 真功能
- 锚点登记: 8类(中问中/英问英/中问英/英问中/分辖区/查不到/长文/移民)x强/中/弱3档=24行, 每行九维0/1/2真值(默认档位分, 可逐维truth_dims自定义陷阱行); source只许synthetic, 正式题来源整条拒.
- 算分: exact/adjacent/opposite格率, 逐维偏差与max_abs_dim_bias, max_total_diff, 档位均分与区分度(强>中>弱), 覆盖缺口逐名(24格), 陷阱红旗(查不到-弱维7判2编造命中/分辖区-弱维3判2串辖区).
- 过关判定: strict/standard(推荐)/loose三档提案线, 覆盖不全或无分 passed=null 不垫绿; 陷阱红旗直接不过.
- 硬闸: winner/sealed_key/identity/ab_mapping/formal_question_id等字段(嵌套也拒); 构造人不得评审自己锚点; CLI status/assess.

## 实物
- 本体 calibration_anchor_desk_2026_12_22.py 6655B sha256 fafcf91a
- 验证 verify-calibration-anchor-desk-2026-12-22.py 3610B sha b1ce8f85: 两遍 21 pass / 0 fail (完美分过关/全1分不过区分度假/陷阱红旗/恒高偏差检出/空表null/拒收8类/CLI实跑)
- 现状 calibration-anchor-desk-status-2026-12-22.json 1004B sha f1c963ab: 锚点登记0/24, 校准分0, 未建未评
- 回归: 盲评打分台 35/0, 校准集方案 33/0 未破

## 边界照实
calibration_built=false, calibration_scored=false, blind_scored=false, 正式表0/64, 阈值0.40未动, winner=null, sealed_key_opened=false, productionReady=false, ruling=null, 未部署.

待指挥官裁: 校准集来源A/B, 过关档定版, 24行规模与陷阱行数, 构造人点名(非评审), 两轮不过换人规则, 校准材料封存落点.
