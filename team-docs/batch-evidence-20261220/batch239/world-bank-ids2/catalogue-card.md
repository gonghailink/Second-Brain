# 目录卡备稿：世界银行国际债务统计（IDS）——待登记入《数据源总台账》5356d4c6

> 状态：备稿。脑嵌入 HTTP 400 阻断，未登记、不冒充已登记。嵌入修复后指挥官亲手入台账并回读销账。

- **源名**：World Bank International Debt Statistics（IDS，source=6）
- **归属**：阿拉丁采集源（结构化官方硬数据）；非意义引擎、非用户多源插座。将来可作母体基础数据面供线图查看。
- **官方入口**：`https://api.worldbank.org/v2/sources/6/country/{ISO3|all}/series/{SERIES}/counterpart-area/{CODE|all}/time/{YRyyyy|all}?format=json`（四维概念 Country/Series/Time/Counterpart-Area；普通 indicator 路径对 IDS 回 not found，必须走 sources/6）。无钥匙，CC BY 4.0，引用 World Bank IDS。
- **覆盖**：债务方 134（中低收入为主，含地区/收入聚合体；发达国家债务人不在内，缺口由 IMF/BIS 补，见 batch239 README）、指标 578、债权人/对方 304、年份 1970–2033（>2025 为未来偿债排期，采集剔除标注）。
- **核心指标（8）**：外债存量总 DT.DOD.DECT.CD、双边 PPG DT.DOD.BLAT.CD、多边 DT.DOD.MLAT.CD、私人债权人 DT.DOD.PRVT.CD、官方债权人 DT.DOD.OFFT.CD、偿债额 DT.TDS.DECT.CD、债务/GNI DT.DOD.DECT.GN.ZS、偿债/GNI DT.TDS.DECT.GN.ZS。债权人拆分靠 Counterpart-Area（中国=730、美国=302、IBRD=901、IDA=905、俄罗斯=087、World=WLD）。
- **口径**：截图「各国欠中国债务」= 2024 年 DT.DOD.DECT.CD × counterpart 中国（含私人债权人），已对账对平（巴基斯坦 22.385 十亿美元等，batch238）。
- **货架**：batch239/world-bank-ids2/shelf/（matrix-2024.jsonl.gz 17,179 行/206,950B；history-wld.jsonl.gz 51,616 行/588,392B；manifest.json 含 sha256/空值计数）。只存非空行，缺失≠零。入 GitHub 货架仓待证据增量线。
- **查询**：ids2_query.py 按债务国/债权人/年份/指标查（聚合体默认剔除）。观势/线图接线待施工。
- **节律**：年度发布（秋季、12 月/4 月刷新）；月度探活 lastupdated（首拉时 2026-11-05），变更才全量拉。单年矩阵约 160s/96MB 原始流量。
- **D1**：全量绝不进 D1；只放本目录卡+热聚合，落前算预算报批（生存线）。
- **补源**：IMF SDMX 2.1（WEO 政府债务/GDP、GDD、IIP、PIP）+ BIS Stats API v2（WS_TC 2.0、WS_DSR、国际债务证券、JEDH），三套口径分源标注禁止混算。入口样本已实拉核实（batch239 README），采集器待建。
- **登记**：2026-12-20 掌舵人闪念立源（15:20）、令「变成我们的数据」（15:23）；batch238 样机、batch239 首拉落架。
