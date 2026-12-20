# BIS 跨境银行债权 LBS（batch458）

分类：阿拉丁采集源。承 batch430 待补「LBS 跨境银行债权集（下一扩面候选）」销账。八维为仲裁层，引擎行不冒充判定；每行 conflict_label + do_not_merge_with。只陈数不下判定。

## 实拉落架（2026-12-20，stats.bis.org/api/v2 WS_LBS_D_PUB，无钥匙，HTTP 200；AUD/CAD/CNY 币种面 404 如实记 gap）

12 维键：FREQ.L_MEASURE(S 存量).L_POSITION(C 债权/L 负债).L_INSTR.L_DENOM.L_CURR_TYPE.L_PARENT_CTY.L_REP_BANK_TYPE.L_REP_CTY.L_CP_SECTOR.L_CP_COUNTRY.L_POS_TYPE(N 跨境/R 本地/U 未分配/A 合计)。单位 USD 百万（UNIT_MULT=6），居住地口径。

| 分片 | 行 | 覆盖 |
|---|---|---|
| shelf/bis-lbs-global.jsonl.gz | 848 | 全球 5A→5J × C/L × A/N/R/U × 2000-Q1–2026-Q2；跨境债权 2025-Q4 $46.75tn、2026-Q2 $49.49tn；跨境负债 2026-Q2 $43.33tn；A=N+R+U 逐季对平 |
| shelf/bis-lbs-bilateral.jsonl.gz | 550,594 | 报告国×对手国矩阵（49 报告方含 5A 聚合、244 对手方含聚合码）× C/L × 跨境 × 2010-Q1–2026-Q2，年分片 17 拉；US→CN 债权 2025-Q4 $16.1bn |
| shelf/bis-lbs-reporter.jsonl.gz | 9,082 | 各报告国跨境总计 × C/L × 2000-Q1–2026-Q2 |
| shelf/bis-lbs-parent.jsonl.gz | 10,188 | 按母国国籍总计（rep=5A）× C/L × 2000-Q1–2026-Q2；美资银行跨境债权 2025-Q4 $6.38tn |
| shelf/bis-lbs-counterparty.jsonl.gz | 49,701 | 各对手国被债权/被负债 × C/L × 2000-Q1–2026-Q2；对华债权 2026-Q2 $0.847tn、对华负债 $1.270tn；对美债权 $10.09tn；对俄债权 $0.037tn/负债 $0.299tn |
| shelf/bis-lbs-cp-sector.jsonl.gz | 43,109 | 对手国×部门（B 银行/P 非金融）× C/L × 2015-Q1–2026-Q2 |
| shelf/bis-lbs-global-sector.jsonl.gz | 1,468 | 全球部门面 × 2000-Q1–2026-Q2；2025-Q4 债权：银行 $21.93tn（关联行 I $13.36tn）、非金融 $10.78tn、企业 $5.28tn、政府 $3.54tn |
| shelf/bis-lbs-global-instr.jsonl.gz | 899 | 全球工具面；2025-Q4 债权：贷款存款 G $28.09tn、债务证券 D $10.54tn、衍生及其他 I $7.80tn |
| shelf/bis-lbs-denom-{usd,eur,jpy,gbp,chf}.jsonl.gz | 各 212 | 全球币种面 × C/L × 2000-Q1–2026-Q2；2025-Q4 跨境债权币种占比 USD 45.4% / EUR 32.2% / JPY 4.9% / GBP 4.6% / CHF 1.2% |

合计 **666,949 行**，货架 gz 约 6.8MB，manifest.json 含 sha256/行数/gaps/nan_dropped。

## 施工实证坑

- **NaN 单元格**：BIS 把保密/未报双边格以字面 `NaN` 发布（双边面 68,444 行、全集 68,462 行），`float('NaN')` 不报错、真值判断亦真——不设有限值闸会把 NaN 当数落架。采集器已加 `math.isfinite` 闸，manifest 记 nan_dropped；缺失≠零。
- 全维通配一季查询 >70s 未回（同 batch430 债务证券坑）；维度全指定键一季 0.3–1.5s，双边年分片 17 拉 169s。
- 双边通配含聚合行（报告方 5A、对手方 5J 及 1C/2B 等区域码），与国家行同架禁相加，查询已排除聚合报告方。
- 中国作报告方只公布对手总计 5J（2026-Q2 跨境债权 $2.144tn），无双边对手拆分，如实缺不拼。
- 部门面 J（无关银行）、工具面 M（短期债务证券）全球面无行（404/空），不编造；AUD/CAD/CNY 币种面 404，人民币面不在公开 LBS 币种拆分内。

## 冲突标注

LBS 居住地口径 ≠ CBS 合并国籍/最终风险口径（WS_CBS_PUB 另集）；银行跨境债权存量 ≠ 世行 IDS 外债存量（部门/工具覆盖不同）≠ BIS 国际债务证券存量；存量≠流量；聚合码（5A/5J/区域码）与国家行禁相加；币种面为美元等值，占比分母为 TO1 全币种。

## 查询/测试

`bis_lbs_query.py CN` 实跑：全球跨境债权 2026-Q2 $49.49tn、对华债权 $0.847tn/负债 $1.270tn、对华债权前五报告方 HK $353.1bn / GB $117.2bn / MO $61.8bn / JP $55.3bn / TW $38.2bn（2026-Q2）。
`test_bis_lbs.py` 12/12 过（manifest 哈希/行数、全球/US→CN/USD 币种/银行部门/美资母国五锚点、A=N+R+U、双边无重键全跨境、全值有限、冲突标签全覆盖、凭证扫描 0）。

判定：**过**（九面实拉落架+锚点对平+NaN 闸+冲突闸+查询）/ 待补——CBS 合并口径集（WS_CBS_PUB，最终风险面）、目录卡入《数据源总台账》（脑嵌入阻断备稿）、货架入仓、观势/线图真接线、季度节律挂载、生产时点属掌舵人保留。未部署未接生产总线。
