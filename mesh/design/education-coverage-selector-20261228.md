# 教育P0补源 + 知识教学选择器（CMD20261228018/019，2026-12-28）

掌舵人原话：「我们现在有没有教育类的数据啊？」「是不是都是发达国家的？还是怎样的」「嗯，我们要全球都有」「这样方便我们以后拓展市场」「我们到时在驾驶舱的知识教学栏目让用户选择各个国家各种年级的知识」

## 三源深挖落行（指标级切片卡，源台账127不重复计数，原卡不动不双算）
- World Bank（原卡主类经济财政）教育切片 `worldbank-education-slice`：官方 Indicators API v2 SE.* 核心10指标（学前/小学/中学/高等毛入学、小学/初中完成、成人/青年识字、小学失学占比、受训教师），许可 CC-BY-4.0 登记，全人口口径。
- UNICEF（原卡主类人口社会）教育切片 `unicef-education-slice`：官方 SDMX EDUCATION/EDUCATION_UIS_SDG，ED_CR/ED_ROFST 模型指标8项，儿童口径（住户调查+模型），与世行差异具名不混算，逐数据集条件许可未清不进可售面。
- UNESCO UIS（已在 education 行）深挖 SDG4：4.1.1/4.1.2/4.1.3/4.1.4/4.2.2/4.6.1/4.c.1，按层级/性别拆分，CC BY-SA 4.0，口径锚。
- 口径冲突具名：完成率/失学率/入学率三源并列不静默合并（core `EDUCATION_CALIBER_CONFLICTS`）。
- 覆盖实数（官方出处，2026-12-28亲核）：UIS 2025-02刷新 SDG4.1.4 报219国/地区(1970-2024)、4.1.3 报214、4.1.1 报148(1995-2023)、4.7.3 首报110；UNICEF 教育管线16指标源自48个UIS代码。世行/UNICEF 逐指标覆盖国家数与最新年份、区域/收入组拆分、缺报国家清单：待官方 API/SDMX 样本抓取亲核后入三表，不冒充全球已覆盖，样本≠全量入库。
- 接线：新切片过 CMD010 分类闸（四字段：教育科研/null/GLOBAL/indicator，未分类=0，桥 education 行）；采集只进统一单 cron aladdin-collect；链照 CMD013，售卖单位照 CMD012。

## 选择器（国家×年级×科目，灰显 OFF_RESERVED，管理员同灰显）
- 国家 ISO+中文名+区域+收入组配置驱动全球清单；年级六段（学前/小学/初中/高中/大学/成人）+各国学制映射（入学年龄/段年限），映射不到具名 `unmapped:学制未映射`；科目闭集9（语文/数学/科学/外语/历史/地理/艺术/体育/计算机），扩闭集须主席落字。
- 落格：有数据亮格带来源/新鲜度/语言标签；无数据灰格具名 gap；闭合式 亮格+灰格=总格（core 测试 3国×6段×9科=162格，亮1灰161）。
- 供料链 education行→总线gw→会员等级判定（总线只核 can_use）→用户按等级选；free 目录 headline、entry 选教育 deep、medium/advanced 照 quota/depth superset；价格保留掌舵人。
- 实现：`src/lib/education-coverage-selector-core.ts` + 测试3/3。Wiki摘要/Skill指针三处同版待 S6 清单线同步（本批仓内正本先行）。

硬闸：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁分子0（分母19）、真数0/118不翻；不开通栏目不部署不开卖，军师API不卖，INTERNAL_ONLY/HOLD不进栏目。
