# ILO 工资/工时正名核验（batch455）

承 batch433 待补「工资/工时流名探 6 候选全 HTTP404，须查 ILOSTAT 数据流目录正名」：本件销账。

## 正名（一手目录核验）
官方目录 `https://sdmx.ilo.org/rest/dataflow/ILO`（SDMX structure JSON，3,834,822B）实拉：**全目录 1,220 流，EAR/HOW 相关 211 流**；旧猜名 `DF_EAR_4MTH_SEX_OCU_CUR_NB` **不在目录**（404 根因：工资族正名是 EMTA/EHRA/EMTM，不是 4MTH/4HRL）。
核准核心 8 流（目录名逐件入 manifest）：
- `DF_EAR_EMTA_SEX_CUR_NB` 平均月薪（雇员，分性别×货币）
- `DF_EAR_EHRA_SEX_CUR_NB` 平均时薪
- `DF_EAR_EMTM_SEX_CUR_NB` 中位月薪
- `DF_EAR_INEE_CUR_NB` 月最低工资
- `DF_EAR_GGAP_OCU_RT` 性别工资差（分职业，%）
- `DF_HOW_TEMP_SEX_NB` 平均周工时（就业者，调查面）
- `DF_HOW_TEMP_SEX_ECO_NB` 平均周工时分行业（调查面；全窗一拉 504，改四段年份分片拉通）
- `DF_HOW_2EMP_SEX_NB` 平均周工时（ILO modelled estimates Nov 2025，分标）

## 实物
- `ilo_wages.py` 5,992B / `ilo_wages_query.py` 803B / `test_ilo_wages.py` 2,398B
- `shelf/ilo-wages.jsonl.gz` 5,257,738B，sha256 `a603fbd7…b584`；manifest 2,594B
- 测试 **6/6 过**（本席实跑）；凭证扫描 0 命中

## 真采实数（2026-12-20，sdmx.ilo.org 无钥匙，510.85s）
8 流 2015–2025 落架 **545,740 行**、303 个地区，频率面 A 159,702 / Q 326,759 / M 59,279（调查面含季/月频，引用必带 period/freq）：
- 分行业周工时 481,113 行；周工时调查面 19,723；modelled 周工时 9,066
- 平均月薪 9,047；中位月薪 7,803；平均时薪 5,589；最低工资 4,903；性别工资差 8,496
- 货币三面 LCU 9,318 / USD 9,025 / PPP 8,999，分标禁混

锚点（只陈数）：中国平均月薪 2022 SEX_T = 5,436 LCU / 806.868 USD / 1,434.75 PPP（中国月薪面止 2022，缺失不填零）；中国最低工资 2024 = 1,930 LCU；中国 modelled 周工时 2025 = 44.56h（调查面中国无行，如实缺）；美国 modelled 周工时 2025 = 36.27h、调查面 2025-Q4 = 37.44h，两面分读不平均。

## 冲突纪律
货币 LCU/USD/PPP 分标禁混；调查面工时 × modelled 工时分标禁混；各国 LFS/工资调查口径分源；最低工资是法定面不是实际收入；只陈数不下判定，判定归八维。

## 待补
EAR 分职业/教育/年龄扩面（目录在册未采）、目录卡入《数据源总台账》（脑嵌入阻断备稿）、货架入仓、观势接线、年节律挂载、生产时点属掌舵人保留。未部署未接生产总线。

判定：正名核验+核心八流落架**过**（batch433 工资工时待补销账）。
