# BIS 合并口径 CBS（batch491）

分类：阿拉丁采集源。承 batch458 待补「CBS 合并口径集（WS_CBS_PUB，最终风险面）」销账。八维为仲裁层，引擎行不冒充判定；每行 conflict_label + do_not_merge_with。只陈数不下判定。

## 口径（BIS DSD BIS_CBS_V2020.10.19 核码）

11 维键：FREQ.L_MEASURE(S 存量).L_REP_CTY.CBS_BANK_TYPE.CBS_BASIS.L_POSITION.L_INSTR.REM_MATURITY.CURR_TYPE_BOOK.L_CP_SECTOR.L_CP_COUNTRY。单位 USD 百万（UNIT_MULT=6），国籍合并口径（母行所在国、全球合并、集团内净额抵销）。

- CBS_BASIS：F=直接对手方（immediate counterparty）、U=担保人/最终风险（guarantor，原 ultimate risk）、O=向外风险转移、P=向内风险转移、Q=净风险转移（向内−向外）。
- L_POSITION：C=对外债权总计（foreign claims）、I=国际债权（F 面）、D=跨境债权、B=本地债权、W=已发担保（U 面表外）、X=信贷承诺（U 面表外）、F=总资产、L=总负债。
- 本件主面 bank_type=4R（对外债权呈现面：cp 不含本国、恒等式对平，见下）；4B 面含本国对手方（如 US 4B C 含对 US $18.28tn、总计 $24.20tn），与 4R 禁混算，4B/4O/4N/4C/4M 未落架。
- 恒等式实测：U 面 C=D+B（2026-Q2 $40.682tn=$23.329tn+$17.353tn，残差 $7.6mn）；F 面 C≈I+本地本币债权 B/LC1（$42.357tn≈$26.132tn+$16.219tn，残差 0.014%）。

## 实拉落架（2026-12-20，stats.bis.org/api/v2 WS_CBS_PUB，无钥匙，HTTP 200 全通，gaps=[]）

| 分片 | 行 | 覆盖 |
|---|---|---|
| shelf/bis-cbs-global.jsonl.gz | 960 | 全球 5A × F/U/O/Q × C/I/B/D/W/X × 2000-Q1–2026-Q2；2026-Q2 F 面对外债权 $42.357tn、U 面 $40.682tn、担保 W $4.709tn、承诺 X $7.680tn、向外转移 O $2.838tn、净转移 Q −$0.723tn |
| shelf/bis-cbs-bilateral.jsonl.gz | 366,194 | 报告银行体系（30 国+5A 聚合）× 对手方 244（含聚合码）× F/U 双面 × 2010-Q1–2026-Q2，年分片 17 拉；GB→CN U 面 2026-Q2 $251.7bn、US→CN F $217.0bn/U $216.7bn、JP→CN U $89.8bn |
| shelf/bis-cbs-counterparty.jsonl.gz | 144,268 | 各对手国被债权（5A）× F/U × C/I/D/B/W/X × 2000-Q1–2026-Q2；对华 U $0.8995tn/F $0.882tn、对美 U $10.915tn、对俄 F $0.0536tn/U $0.0494tn（2026-Q2） |
| shelf/bis-cbs-reporter.jsonl.gz | 15,890 | 各报告银行体系对外债权总计 × F/U × 2000-Q1–2026-Q2；U 面 2026-Q2 JP $5.86tn、US $5.84tn、GB $5.50tn、FR $4.65tn |
| shelf/bis-cbs-cp-sector.jsonl.gz | 82,087 | 对手国×部门（F 面国际债权）× 2015-Q1–2026-Q2 |
| shelf/bis-cbs-cp-sector-u.jsonl.gz | 81,808 | 对手国×部门（U 面对外债权）× 2015-Q1–2026-Q2；对华 2026-Q2 银行 $196.3bn/官方 $179.9bn/非银私人 $521.5bn（非银金融 $129.8bn+非金融私人 $391.7bn） |
| shelf/bis-cbs-maturity.jsonl.gz | 70,233 | 国际债权剩余期限 U≤1年/M 1–2年/N>2年/X 未分配 × 对手国 × 2000-Q1–2026-Q2；全球 2026-Q2 U $12.19tn/M $1.28tn/N $7.65tn，三桶和 $21.12tn < I $26.13tn，差额为未报期限面如实登记不拼凑 |
| shelf/bis-cbs-risk-transfer.jsonl.gz | 47,021 | 风险转移 O/Q × 对手国 × 2000-Q1–2026-Q2（P 向内面公开集无行）；对华 O $47.3bn/Q +$59.4bn、对美 O $576.2bn/Q +$150.1bn、对俄 Q −$3.5bn（2026-Q2） |

合计 **808,461 行**，货架 gz 约 8.0MB，manifest.json 含 sha256/行数/nan_dropped/gaps。

## 施工实证坑

- **NaN 保密格**：同 LBS，双边面字面 `NaN` 181,634 行（全集 183,544 行），`math.isfinite` 闸丢弃、manifest 记 nan_dropped；缺失≠零。
- **中国不是 CBS 报告国**：报告方 30 国无 CN（LBS 中国只报对手总计、CBS 干脆不在册），对华敞口只能从对手面/双边面读，禁拿 LBS 居住地口径冒充合并口径。
- **4B≠4R**：4B 含本国对手方债权（US 4B C $24.20tn vs 4R $5.92tn），误用 4B 会把对外债权夸大数倍；本件全架 4R 并逐行标 bank_type。
- 期限桶不加总等于国际债权（未报期限差额约 $5.0tn），禁按比例摊派。
- 聚合码（5A/5J/区域码）与国家行同架禁相加，查询已排除 5A 报告方。

## 冲突标注

CBS 国籍合并口径 ≠ LBS 居住地口径（batch458）≠ 世行 IDS 外债存量 ≠ BIS 国际债务证券存量；F 直接对手方面 ≠ U 担保人/最终风险面（差额即风险转移，禁平均）；表外担保/承诺 W/X ≠ 表内债权 C 禁相加；存量≠流量。

## 查询/测试

`bis_cbs_query.py CN` 实跑：对华 F $0.882tn/U $0.8995tn、U 面前五报告体系 GB $251.7bn/US $216.7bn/JP $89.8bn/TW $52.1bn/FR $46.1bn（2026-Q2）。
`test_bis_cbs.py` 12/12 过（manifest 哈希/行数、全球双面锚点、U/F 两恒等式、对华/对美/对俄锚点、双边无重键全有限、部门加总、期限桶、风险转移 P 面无行、凭证扫描 0）。

判定：**过**（八面实拉落架+恒等式对平+NaN 闸+冲突闸+查询）/ 待补——4B/4O 银行类型面、目录卡入《数据源总台账》（脑嵌入阻断备稿）、货架入仓、观势/线图真接线、季度节律挂载、生产时点属掌舵人保留。未部署未接生产总线。
