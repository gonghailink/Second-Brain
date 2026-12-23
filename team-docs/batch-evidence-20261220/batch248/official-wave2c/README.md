# 官方数据第二波尾批（batch248）

分类：阿拉丁采集源（batch244 注册表挂载）；意义引擎只作核验副路；八维为仲裁层在引擎之上，引擎行数据不冒充八维判定。冲突审计闸：每行 registry_id（注册表实存）+ calibre + conflict_label + do_not_merge_with，混口径聚合抛错（单测覆盖）。

## 实拉落架（2026-12-20，官方入口，0 失败，无钥匙；SEC 须 UA 标识+限速 0.15s）

| 分片 | registry_id | 行 | 口径 |
|---|---|---|---|
| shelf/bis-dsr.jsonl.gz | bis-tc | 3,036 | BIS WS_DSR 偿债比（债务偿付/收入 %），32 国 × P/H/N 借款人 × 2015 起季频；美私人部门 2026-Q2=14.2% |
| shelf/bis-debt-sec.jsonl.gz | bis-ids-sec | 7,457 | BIS WS_DEBT_SEC2_PUB 国际债务证券（注册表原名 WS_DEBT_SEC2 更正：公开 dataflow 带 _PUB，旧名 404 实证），2015 起季频，干净总计切片（国际市场/全币种组分标 A/F/D 防重复计数）；存量 2026-Q3=$35.91tn |
| shelf/ilo-employment.jsonl.gz | ilo | 5,866 | ILO SDMX 官方门（sdmx.ilo.org，合法门核查过；rplumber 亦活，bulk 直链 404 如实记），失业率+就业人口比，SEX_T/15+，2015–2025；中国失业率 2024=4.59% |
| shelf/sec-edgar-sample.jsonl.gz | sec-edgar | 937 | SEC EDGAR XBRL companyconcept，5 公司（AAPL/MSFT/NVDA/AMZN/JPM）× 6 概念 × 10-K FY 2015 起，带 accn 可回溯原文；AAPL 资产 FY2026=$404.5bn |

合计 17,296 行。manifest.json 含 sha256 与各源原始字节。

## 冲突标注（防与八维/各引擎冲突）

- BIS 证券存量/发行 ≠ 世行 IDS 贷款矩阵（互补：证券持有 vs 贷款），禁混算；BIS DSR 偿债比 ≠ WS_TC 信贷/GDP ≠ IMF 政府债务/GDP，三口径分标。
- ILO 为模型估算（source_note 实标 Modelled Estimates），与各国劳动力调查分标禁混算；2026+ 为预测已剔除，禁止当现行就业数据。
- SEC XBRL 结构化归阿拉丁，申报全文归意义引擎（us-sec 已核），同源两面不双采；accn 为两面连接键。
- BIS 币种组 A=全币种总计、F=外币、D=本币，查询默认 A，混加即重复计数（单测守 2025-Q1 总计唯一行）。

## 查询样机

`wave2c_query.py --dsr US | --debtsec | --ilo CHN | --sec AAPL`，输出带冲突标签，实跑通。

## 判定

过（四源实拉落架+注册表挂载+冲突闸+查询样机，测试 6/6）/ 待补——BIS 按发行人居住国扩面（现 3P 全球总计切片）、ILO 工资/工时指标与分性别年龄扩面、SEC 全市场/13F 扩采与帧数据、目录卡入台账 5356d4c6（脑嵌入 HTTP400 阻断，备稿不冒充）、货架入仓、观势真接线、节律挂载、生产时点属掌舵人保留。未部署未接生产总线，D1 只目录卡+热聚合待预算。
