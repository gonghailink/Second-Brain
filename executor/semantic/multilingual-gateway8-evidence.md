# 意义引擎全语言翻译网关第八格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/multilingual-gateway8-evidence.md` + `multilingual_gateway8.py`。

## 做法（第七格盲测漏检类，通用机制修复）
- **出口口语**：卖给别的国家类说法跨语言入银行词（zh 卖给别的国家/往国外卖、id dijual/menjual ke negara lain、ur دوسرے ملکوں کو بیچ、bn অন্য দেশে বিক্রি、en sell to other countries、de/ja/ko/es/hi 对应说法），sell/abroad 组合组扩 dijual/menjual/بیچتا/negara lain/دوسرے ملک/别的国家/other countries 等，未见组合也能触发 exports。
- **中文没活干类**：银行词 没活干/没活儿/找不到活干/没饭碗，work 组扩 活干/活儿/饭碗/生计，neg+work 组合模式触发 unemployment；id nganggur/tidak ada kerjaan、ur بے کار、bn কাজকর্ম নেই 同步。
- **模式优先级**：指标模式先于人口 people+count 模式评估；人口银行词组（ur کتنے لوگ、zh 多少人）在已有指标概念且未问 canonical 人口词时被抑制，不再抢 id 寿命/ur 失业/zh 没活干 问题；真人口问题（德国人口/德国住着多少人）照常触发。
- **字段名结构面**：指标编码在字段名里也算结构命中（Comtrade fobvalueUSD/flowCode 的 exports），第七格只查字段值，uncomtrade 出口条目永不命中 exports 面、被实体人口条目挤出 Top5。短 facet 词须整 token 命中（防 'ind' 误中键名 indicator，首跑回归实测抓修，见下）。
- 附带漏检类扩词：mortality bayi/اموات、id 寿命 usia 变体、gdp perekonomian/বড়。

## 实数（384 条目、62 源）
- **新盲测 blind4**（代码冻结 sha256 `82403ae5…` 后才定义，22 查询：出口口语 8 + 没活干类 8 + 寿命/死亡 3 + 人口守卫 3，未据此调参）：Recall@5 **0.3091 → 首跑 0.8545**，Recall@10 0.539→0.8799，MRR 0.2544→0.9091。出口意图 china_exports 0.5→**1.0**、japan_exports 0→**1.0**；德国没活干 0→1.0；id 寿命 0→1.0。逐语言 zh 0.2571→0.8286、id 0→0.9167、ur 0.5→0.875、bn 0.3333→0.6667。
- **首跑后回归抓修（如实披露）**：首跑回归 blind13 1.0→0.95、paraphrase2 0.8974→0.8333，根因字段名匹配子串误中（'ind'∈'indicator' 使所有 unicef 条目冒充印度死亡率）。改 token-aware 后复跑：blind4 Recall@5 **0.9000**（复跑属回归验证，不冒充未触碰盲测；首跑 0.8545 才是盲测数，blind4_first_run.json 留档），回归 main13 **1.0**、blind13 **1.0**、paraphrase2 **0.8974** 与第七格持平无回退，blind3（已曝光）0.6333→**0.9000**。
- 盲测漏检如实保留、未据此调参：zh「中国闲在家里的人有多少」未触发失业（闲在家里类未覆盖）、bn「কাজকর্ম ছাড়া」未触发失业、zh「德国一共有多少居民」人口概念未触发（居民单字组未覆盖，Recall@5 0.8 靠实体命中）。下一格修闲置类与居民类词组，须用新盲测验收。
- 开发集：中国多少人没活干/没活儿/找不到活干均触发 unemployment 且 ilostat 居首；中国卖给别的国家触发 exports 且 uncomtrade 居首；德国人口守卫正常。时延约 300–365ms/查询（16 变体全扫，倒排索引格未并入本格）。

## 缺口与诚实边界
- 16 语言 20 概念，离「所有语言」还远；词典仍人工 curated 种子，无机器翻译、无 embedding（DEGRADED 未冒充）；语料 384 条英文为主，母语条目面薄，靠翻译网关变体命中英文证据，原文证据语言标签照带。
- 人口抑制规则在「同时问人口与指标」的复合问题上会丢人口概念，复合意图未测；字段名匹配只认 facet 词表，编码型字段值（flowCode=X）仍靠 fobvalue 键名命中。
- 未接 gw 总线统一检索门、未送阿拉丁、未部署；不冒充全语言完美。下一格：闲置/居民类词组（新盲测验收）→ 倒排索引并入降时延 → 母语语料扩容 → embedding 恢复混合召回 → gw 检索门（部署保留域）。

## 实物
- multilingual_gateway8.py 10,651B sha256 `75c6da95524b1cf1a29179c8e818522135a6b5c1b0913c09155e1d1b9387bfbe`（可复跑；盲测冻结版 sha256 `82403ae5…`，token-aware 修复后为现版）
- paraphrase4_blind.py 2,800B sha256 `8655f07a…d10bc1`；run_cell8.py 5,209B
- results.json 251,053B sha256 `c73efdec…fecf7d`；blind_before.json 245,948B；blind4_first_run.json 229,008B；blind_after.json 231,707B
- verify_readback.py 独立读回 12/12 ALL PASS
