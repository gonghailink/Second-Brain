# 海峡余面六面板（batch561/chokepoint-rest，2026-12-20）

判定：**样机过**，测试 **10/10 过**（本席实跑）。承 batch502 剩余队列与 batch526 津轻后余面，一次补齐最后 6 处，28 咽喉面板覆盖 **22→28/28，剩余 0**。未部署未接生产总线。

## 核验实证
- EIA STEO 原文架 batch439/447/453/459/465 对 yucatan/oresund/magellan/mona/windward/torres grep **零命中**（exit=1），六处均无 EIA 油流表，油流面标 `missing_verified`，禁船数推油流、禁编造 mb/d。
- PortWatch 日度架 batch424 六处各 **2,904 日**（2019-01-01..2026-12-13），船型恒等式坏日 **0**；2026-11 数与 batch502 审计逐一对平（50.03/39.87/4.37/11.4/15.03/8.97）。
- 双基线 batch490 定版同挂：A=2025 日加权近况，B=2022–24 年均中位结构；另附同月（11 月）基线比防季节误读。船数≠油流/货值，全部 ais-visible 分标，只陈数不归因，判定归八维。

## 六面实数（2026-11，AIS可见）
- **尤卡坦海峡 Yucatan Channel**：2026-11 50.03 艘/日，总船第11、油轮第8；双基线 /2025 1.044、/结构 1.117，class=usable dev=1.07，同月比 1.09；构成 n_container 9.93(19.9%/cap12.1%)、n_dry_bulk 6.43(12.9%/cap21.6%)、n_general_cargo 4.37(8.7%/cap1.5%)、n_roro 0.73(1.5%/cap0.2%)、n_tanker 28.57(57.1%/cap64.7%)；串联/替代面 Panama Canal, Windward Passage, Mona Passage 禁相加。
- **厄勒海峡 Oresund Strait**：2026-11 39.87 艘/日，总船第14、油轮第15；双基线 /2025 0.847、/结构 0.879，class=usable dev=1.039，同月比 0.879；构成 n_container 4.67(11.7%/cap9.8%)、n_dry_bulk 6.73(16.9%/cap26.4%)、n_general_cargo 17.1(42.9%/cap32.0%)、n_roro 2.3(5.8%/cap1.8%)、n_tanker 9.07(22.7%/cap29.9%)；串联/替代面 Dover Strait, Gibraltar Strait 禁相加。
- **麦哲伦海峡 Magellan Strait**：2026-11 4.37 艘/日，总船第25、油轮第25；双基线 /2025 1.089、/结构 0.988，class=usable dev=0.907，同月比 1.086；构成 n_container 0.37(8.4%/cap4.5%)、n_dry_bulk 2.27(51.9%/cap57.0%)、n_general_cargo 0.37(8.4%/cap3.9%)、n_roro 0.13(3.0%/cap0.4%)、n_tanker 1.23(28.2%/cap34.2%)；串联/替代面 Panama Canal, Cape of Good Hope 禁相加。
- **莫纳海峡 Mona Passage**：2026-11 11.4 艘/日，总船第21、油轮第21；双基线 /2025 1.033、/结构 1.063，class=usable dev=1.03，同月比 1.106；构成 n_container 3.47(30.4%/cap28.4%)、n_dry_bulk 2.73(24.0%/cap43.8%)、n_general_cargo 1.8(15.8%/cap3.1%)、n_roro 0.47(4.1%/cap0.3%)、n_tanker 2.93(25.7%/cap24.4%)；串联/替代面 Windward Passage, Yucatan Channel, Panama Canal 禁相加。
- **向风海峡 Windward Passage**：2026-11 15.03 艘/日，总船第20、油轮第23；双基线 /2025 0.959、/结构 0.995，class=usable dev=1.038，同月比 1.006；构成 n_container 7.83(52.1%/cap67.0%)、n_dry_bulk 1.43(9.5%/cap16.7%)、n_general_cargo 2.3(15.3%/cap3.5%)、n_roro 2.2(14.6%/cap2.7%)、n_tanker 1.27(8.4%/cap10.2%)；串联/替代面 Mona Passage, Yucatan Channel, Panama Canal 禁相加。
- **托雷斯海峡 Torres Strait**：2026-11 8.97 艘/日，总船第23、油轮第24；双基线 /2025 0.94、/结构 0.951，class=usable dev=1.012，同月比 0.948；构成 n_container 1.17(13.0%/cap12.4%)、n_dry_bulk 5.5(61.3%/cap71.5%)、n_general_cargo 0.83(9.3%/cap1.3%)、n_roro 0.2(2.2%/cap0.4%)、n_tanker 1.27(14.1%/cap14.3%)；串联/替代面 Lombok Strait, Sunda Strait, Makassar Strait 禁相加。

## 纪律闸
scope=`ais-visible-only+no-eia-oilflow-table+dual-baseline+no-adding-faces`；headline 必带 AIS可见+无EIA油流表+双基线+禁相加+判定归八维，单标 claim（油流归零/原油咽喉/集装箱咽喉/封锁已证/贸易暴增/贸易崩塌/航运崩塌/通航已恢复/通航暴跌）闸实测拦截，去标签同拦。尤卡坦油轮过半（57.1%）亦只陈构成、不称原油咽喉；莫纳集装箱居首未过半（30.4%）禁称集装箱咽喉。加勒比三面（尤卡坦/莫纳/向风）与巴拿马互为串联/替代，禁加总互推；托雷斯与龙目/巽他/望加锡替代面禁相加；麦哲伦小流量（4.37）禁拿比值宣称航线兴衰。

## 实物
- `chokepoint_rest.py`、`test_chokepoint_rest.py`（10/10）、`sample-output.json`（6 面真跑全量）

## 待补
观势真接线合并 28 面板链（平行链并轨）、英文别名六面入路由、货值面另源过冲突审计、目录卡入台账（脑嵌入阻断）、生产时点保留域。
