# 语义术语对齐台证据 2026-12-22（S2，待指挥官验收，不自销账）

## 真功能
- 中英术语对登记校验：中文须含汉字、英文须拉丁且无汉字、8域（法律/移民/经济/金融/医疗/教育/科技/通用）、4辖区（china/united-states/european-union/global）、来源指针必填、别名校验；winner/sealed_key/identity/api_key/token等字段嵌套也整条拒。
- 对齐审计：同域同辖区内同中文异英文/同英文异中文判冲突；跨域/跨辖区异译只标记 cross_scope_variants 不判冲突（分辖区异译合法）；重复 term_id 检出；按域/辖区计数。
- 查询扩展：查询命中中文术语加英文对译、命中英文加中文，别名算命中，输出 expanded_query 供跨语言检索同查。CLI `status|audit <file>|expand <file> <query>`。

## 现状真数
- 无现成术语表，登记 **0** 条从0起，合成样例（宪法/公民/绿卡）只在验证里、不入真账。
- 正式盲评 **0/64**、阈值 **0.40** 未动、winner=null、密封键未开。

## 实物
- 本体 terminology_alignment_desk_2026_12_22.py 5,010B sha256 `4a811283`
- 验证 verify-terminology-alignment-desk-2026-12-22.py 3,275B sha `2d0bfb57`：实跑两遍均 **21 pass / 0 fail**（校验拒收9类、冲突/跨辖区/重复、扩展中英别名无命中、CLI三路）
- 状态 terminology-alignment-desk-status-2026-12-22.json 564B sha `d72f3ed2`（本体实跑生成）
- 回归：校准锚点台 21/0、跨语言查询台 26/0 未破

## 边界
productionReady=false、ruling=null、未部署。待指挥官裁：8域/4辖区口径定版、首批术语登记来源与唯一操作人、扩展词权重（与原查询同权或降权）、与跨语言查询台并轨方式。
