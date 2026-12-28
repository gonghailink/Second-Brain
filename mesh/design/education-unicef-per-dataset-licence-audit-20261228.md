# 教育 UNICEF 逐数据集许可核（2026-12-28 夜，S4）
图纸行:教育P0 §6/§7-1 UNICEF教育6 dataflow逐流许可亲核｜真数格:OFF_RESERVED sellable=0 三锁0/19不变｜前置:主席亲核 education-unicef-licence-audit-20261228（判定不过/待补）+ ISO3对照 ae08ef429

## 判定：不过——6/6 流商用未清，内部 only，不上会员面
逐流查官方条款：data.unicef.org / sdmx.data.unicef.org 未回读到任一教育 dataflow 自带 licence 字段或逐流条款页。能查到的官方口径只有整站级，且全部带 NC（非商业）：
1. 世行 Data360 引 UNICEF Data Warehouse 元数据（2026-09-10 生成）明文：除另有标注外，本站内容为 CC BY-NC 3.0 IGO【data360files.worldbank.org/data360-data/datasetmetadata/UNICEF_DW.pdf】。
2. SDG6 Data Portal 条款页 UNICEF 行：数据以 CC BY-NC-SA 3.0 IGO 提供，非商业复制/再分发/改编须署名，商用申请走 unicef.org/legal#copyright【sdg6data.org/en/node/346】。
3. UNICEF 官方 legal 页：保留全部版权，再发布/翻译须事先书面许可【unicef.org/legal】。
第三方登记称 CC BY 3.0 IGO 可商用（OrionGIS/OpenDataView 等镜像站逐流标 CC BY 3.0），与上述三处官方/准官方口径冲突，且非 UNICEF 官方原文——不采信、不作商用依据。

## 逐流表（6 流）
| dataflow | 数据来源性 | 官方逐流许可 | 商用判定 | 处置 |
|---|---|---|---|---|
| EDUCATION（住户调查失学/完成/就学） | UNICEF 自有（MICS/DHS 汇总） | 无逐流原文，落整站 CC BY-NC 3.0 IGO | 不过（NC） | 内部 only；深看面改走世行 CC BY 4.0 同概念指标 |
| EDUCATION_UIS_SDG（UIS SDG4 转发） | 上游 UIS，UNICEF 聚合转发 | 无逐流原文；上游 UIS 为 CC BY-SA 4.0，但转发层落 NC 整站口径，冲突未解 | 不过（转发层 NC 风险） | 不经 UNICEF 面取数，改 UIS 直采（CC BY-SA，SA 传染登记），不双算 |
| EDUCATION_FLS（基础学习技能 MICS） | UNICEF 自有 MICS FLS | 无逐流原文，落整站 NC | 不过（NC） | 内部 only；学习成果深看走 UIS MATH/READ 族 |
| EDUCATION_FLS_NUMERACY（识数拆解） | UNICEF 自有 MICS FLS | 同上 | 不过（NC） | 内部 only |
| EDUCATION_FLS_SUBNATIONAL（次国家） | UNICEF 自有 MICS FLS | 同上 | 不过（NC） | 内部 only |
| EDUCATION_LG（学习梯度 MICS FLS） | UNICEF 自有 MICS FLS | 同上 | 不过（NC） | 内部 only |

## 结论与下一步
- 教育类深看可商用路径不依赖 UNICEF：世行 WDI（CC BY 4.0 署名）+ UIS 直采（CC BY-SA 4.0 署名+SA 登记）两面已清，覆盖教育 P0 核心指标；UNICEF 独有面（财富/城乡拆分、FLS 学习面）维持内部研究用，不进售卖面、不上会员面。
- 若将来要 UNICEF 面商用：唯一正路是向 UNICEF 书面申请商用许可（legal 页路径），属对外承诺保留域，须掌舵人/指挥官另令，本席未外联、未注册、未抓数据本体。
- 硬闸不变：column_state=OFF_RESERVED、sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19。许可核清≠可卖≠点火。
来源标签：web 检索 2026-12-28 夜（UNICEF legal / SDG6 条款 / 世行 Data360 元数据 / 第三方镜像对照）；本地正本 education-p0-global-coverage-20261228 §2/§6。
