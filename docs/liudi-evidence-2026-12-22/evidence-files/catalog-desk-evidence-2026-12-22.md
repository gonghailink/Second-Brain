# 语义目录台证据 (S2, 2026-12-22, 待指挥官验收不自销账)

## 真功能
- 目录卡一卡双坐标: 十七类 (AI算力/主权评级/财富迁移/宜居/幸福/自由度/人均GDP/医疗/教育/人口/能源/粮食/贸易/军事开支/创新专利/跨境金融/治理) x 四级 (L1官方原始/L2独立对照/L3物理痕迹/L4展示镜像, 四级口径提案待定版)。
- 登记校验: 类别1-17/级别1-4/锁腿 official-independent-denominator-none/许可 clear-half-blocked-unverified/语言/辖区, https 指针必填, 未知字段拒。
- 审计: 17x4=68格覆盖矩阵逐格计数, 空类/空级逐名, 逐类三锁腿缺口逐名, 重复 card_id/URL/同类同名检出, 许可未清逐名; 三腿有名 != 三锁齐。
- 检索: 关键词 x 类别 x 级别 x 锁腿, 结果带双坐标 (如 7xL1); CSV 导出。
- 硬闸: winner/sealed/identity/凭证/自报 complete/capture_allowed/registered/paid 嵌套也整条拒; `capture_allowed` 恒 false, 本台永不放行首抓。
- CLI: `status | audit <cards.json> | search <cards.json> <kw> [--cat N] [--level N] | export <cards.json>`。

## 现状真数 (本体实跑 status)
- 已登记目录卡 **0**; 68格覆盖 0, 空类 17/17 逐名在状态件。
- batch5 官方核查证据文件在盘 **992** 件 (实数 glob), 证据在盘 != 目录卡已登记, 登记须逐卡录入校验, 未塞合成冒充。
- 种子语料 11 篇; 完整三锁 **0/17**; 盲评 0/64, 阈值 0.40, winner=null。

## 实物
- 本体 `catalog_desk_2026_12_22.py` 9,500B sha256 `6e9502e8`
- 验证 `verify-catalog-desk-2026-12-22.py` 4,762B sha `73a42a58`: 实跑两遍均 **31 pass / 0 fail** (矩阵/空类/腿缺口/重复三类/许可/检索四路/CSV/拒收9类/真现状/CLI两路); 回归融合台 25/0 未破。
- 状态 `catalog-desk-status-2026-12-22.json` 4,499B sha `91d6971b`, 本体实跑生成。

## 边界
`productionReady=false, ruling=null, self_closed=false`, 未部署不揭盲。合成卡只在验证里, 不入真账。

## 待指挥官裁
四级口径定版、batch5 992件证据转目录卡登记的唯一操作人与逐卡字段补齐方式、与采集登记台 (0/83) 并轨方式; 付费/商用停报 James。
