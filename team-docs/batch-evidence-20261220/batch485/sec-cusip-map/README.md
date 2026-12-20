# batch485 CUSIP 映射核验（2026-12-20）

补 batch470 13F 货架待补项「CUSIP→ticker 映射面」。判定：**部分过**
（值覆盖高、件数覆盖中；歧义/未决如实登记不硬配；许可闸未清禁外售）。

## 三源（全官方/交易所公开面，无钥匙）

| 源 | 规模 | 面 |
|---|---|---|
| SEC 13(f) 官方名单 2026Q3 TXT | 23,719 条，Last-Modified 2026-10-08 | CUSIP 权威面：发行人（28 字符截断）/描述/状态 *A*/*D*/期权指示；无 ticker |
| SEC company_tickers_exchange.json | 10,331 行，2026-12-18 | ticker/CIK/交易所；无 CUSIP |
| Nasdaq Trader 符号目录（两文件） | 5,583+7,691 非测试证券，2026-12-18 18:01 | ticker/证券全名（含类别股/优先股/ETF 描述）；无 CUSIP |

候选池 16,516（目录为主 + SEC-only 补 OTC）。映射靠发行人名称归一
（缩写表/截断前缀/词序无关/复数折叠）+ 证券类型闸 + 类别字母闸，
分层记置信；另抽 100 样本经 OpenFIGI 无钥匙限额内交叉核验。

## 覆盖（货架 12,175 个 CUSIP，Q3 总值 $16.484 万亿）

| 层 | 件数 | 件数占比 | Q3 值 | 值占比 |
|---|---|---|---|---|
| A_exact | 6,971 | 57.3% | $14.965 万亿 | 90.8% |
| B_fuzzy_unique | 1,131 | 9.3% | $0.769 万亿 | 4.7% |
| ambiguous | 1,064 | 8.7% | $0.341 万亿 | 2.1% |
| unresolved | 3,009 | 24.7% | $0.408 万亿 | 2.5% |
| **已映射** | **8,102** | **66.5%** | **$15.734 万亿** | **95.45%** |

- 官方名单在册率 **12,175/12,175 = 100%**；状态：空白 11,341、
  *A* 新增 449、*D* 删除 385（删除面映射率最低，退市/更名时滞）。
- 按类型：common 5,888 件映射 4,832；fund 4,007 件映射 1,740
  （基金名缩写/信托系列名是最大未决面）；option 1,136 件映射 980
  （映射到标的面）；note/ETN 361 件仅映射 2（票据名不在目录核内，
  如实未决，防配到发行人普通股）。
- 锚点全对：AAPL/AXP/KO/BAC/JPM/SPY/IWM，Alphabet A=GOOGL、
  C=GOOG 分开，Berkshire B=BRK.B、A=BRK.A 分开。

## 校验位与期权伪 CUSIP

标准校验位不合 1,131 个，**全部**是发行码 90/95 的期权伪 CUSIP
（另 5 个同码偶然合位）；非期权 CUSIP 校验位 100% 合算法——
数据不坏，期权伪码第九位本就不是普通校验位，货架单标
`option_pseudo_cusip`。put/call 行亦多用标的普通股 CUSIP，
判读须用货架 `put_call` + 官方描述，不能只看 CUSIP。

## OpenFIGI 交叉核验（100 样本：已映射前 30+随机 30、歧义 20、未决 20）

已映射 60 件中：**同意 52、分歧 2、无结果 6**。
- 分歧 2 件均为 B 档基金/ADR 近名（MSOGF vs MNSO、WMSB vs PYLD）——
  B 档是误差面，使用时须带层标，A 档样本零分歧。
- 无结果 6 件含期权伪码/外国发行人（exchCode=US 过滤下无 FIGI），
  不判我方错。
- 核验中抓到并已修一类真误配：ETN/票据标题（NT LKD/杠杆）曾配到
  发行人普通股，现类型闸单列 note 面如实未决。

## 许可闸（重要）

CUSIP 号码/描述为 ABA/CUSIP Global Services（FactSet 运营）许可标识，
SEC 名单声明未经 CGS 许可不得再分发。本货架**仅内部核验**，
禁厂商面出售、禁公开再分发；对外供数前须清许可或只供
ticker/FIGI 面（FIGI 开放）。每行带 `conflict_label`。

## 口径与待补

- 时滞：13F 货架 2026Q2/Q3，目录/SEC tickers 为 2026-12-18 快照；
  更名/退市（WBD、MMC、KENVUE、SYSCO Holdings 等）如实未决。
- 名称映射非 CGS 权威映射；歧义 1,064 件保留候选清单不硬配。
- 待补：基金名缩写词表扩充（EMKT/AGGBD 类）、OpenFIGI 全量
  （须钥匙，凭证保留域）、目录卡/货架入仓（许可闸后）、
  观势接线、季度增量节律、生产时点保留。
- OpenFIGI 为公开映射 API 样本核验；生产器官采纳前须按总线神经
  与许可/限额评估，不静默变平行神经。

## 文件

- `sec_cusip_map.py` 采集/匹配器（29,589B）
- `sec_cusip_query.py` 查询样机（CUSIP/ticker/--tier/--top-unresolved）
- `test_sec_cusip_map.py` 测试 10/10
- `shelf/sec-cusip-map.jsonl.gz` 12,175 行，769,373B，
  sha256 `466893cf…a8d7ff`
- `shelf/manifest.json` 源哈希/分层分账/OpenFIGI 明细/许可标
