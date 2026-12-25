# 意义引擎全语言翻译网关第十格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/multilingual-gateway10-evidence.md` + `multilingual_gateway10.py`。

## 做法（第九格盲测韩英葡漏检类，通用机制修复）
- **韩语无工作否定**：neg 组扩 없이/없이는，work 组扩 직업/일거리/생계/밥벌이，neg+work 组合触发 직업도 없이/일거리도 없는/밥벌이도 없이 类；裸工作名词 일（일/일이/일을/일도/일은）只走精确 token 规则与 없- 否定组合触发 할 일이 없이 类——일 不入前缀匹配 work 组，防 일본（日本）被读成工作（开发集实测不误触发）。idle 组扩 빈둥/빈둥거리，집에서 빈둥거리며 触发 idle+home。
- **英语 stay-home 类**：home 组扩裸词 home（第九格只有 at home 短语，stay/sit/stuck home idle 永不触发）+ indoors/in the house/staying in；idle 组扩 doing nothing/nothing to do/sitting around。idle+home 组合任意搭配触发；只有 idle 没有 home、只有 home 没有 idle 均不触发（开发集实测）。
- **葡语居民优先于弱寿命**：葡/西/俄等计数词兼时长词（quantos/cuantos/сколько），「多少居民住在 X」先触发 live+long 寿命、人口被抑制。仲裁规则：life_expectancy 只由 live+long 模式触发（无银行/规范寿命短语）、居民 people+count 读法在场、且无年龄/寿命锚词（anos/idade/média/살/수명/岁/years old 等多语言锚表）时，居民读法胜出。显式寿命问法（银行短语命中或锚词在场，如 quantos anos vivem em média os moradores）仍归寿命、人口继续被抑制。规则跨语言通用，西语 ¿Cuántos habitantes viven…? 同样修复（盲测迁移实测）。

## 实数（404 条目、66 源，语料较第九格 384/62 续增；before/after 同语料同口径）
- **新盲测 blind6**（代码冻结 sha256 `180ec3e7…` 后才定义，25 查询：韩 9 + 英 7 + 葡 8 + 西 1 迁移，含寿命守卫 5，未据此调参，首跑即盲测数，blind6_first_run.json 留档）：Recall@5 **0.56 → 1.0**，Recall@10 0.62→1.0，MRR 0.5613→1.0，Precision@5 0.272→0.456。逐语言 ko 0.4444→1.0、en 0.5714→1.0、pt 0.725→1.0、es 0.2→1.0（n=1）。意图：闲置类 china/germany 0.3333→1.0、japan 0→1.0；无工作否定 0.5→1.0；居民人口 japan 0.7333→1.0、germany 0.4→1.0、india 0.8→1.0；寿命守卫前后均 1.0（仲裁不抢显式寿命问法）。
- **回归无回退**：main13 **1.0**、blind13 **1.0**、paraphrase2 **0.8974**、blind3 **0.9**、blind4 **1.0** 与第九格持平；blind5（已曝光）0.888→**1.0**，第九格三漏检（ko 일 없이 집에서 / en stay home idle / pt quantos moradores vivem）全闭合。
- 开发集：三漏检原句均触发且 ilostat/worldbank 居首；葡/韩寿命守卫只触发 life_expectancy；일본 주민 몇 명 只触发 population 不误读 unemployment；idle alone / home alone 不触发。时延约 173–258ms/查询（共享 CPU 波动，变体全扫，倒排索引格未并入本格，不宣称提速）。

## 缺口与诚实边界
- blind6 是针对三漏检类的定向小集，1.0 是该类饱和、不是全语言完美；下一格须换新意图/新语言面盲测（如法/德/日居民-寿命歧义、复合意图同时问人口与指标仍丢人口概念未测）。
- 16 语言 20 概念，离「所有语言」还远；词典与年龄锚表仍人工 curated 种子，无机器翻译、无 embedding（DEGRADED 未冒充）；语料 404 条英文为主，母语条目面薄，靠翻译网关变体命中英文证据，原文证据语言标签照带。
- idle+home 假设失业语境，休闲说法仍误触发（「周末闲在家里看电视」触发 unemployment，如实记录未修）；居民仲裁只管模式触发且无锚词的弱寿命，银行短语误命中类未覆盖。
- 未接 gw 总线统一检索门、未送阿拉丁、未部署；不冒充全语言完美。下一格：新意图新语言面盲测 → 倒排索引并入降时延 → 母语语料扩容 → embedding 恢复混合召回 → gw 检索门（部署保留域）。

## 实物
- multilingual_gateway10.py 7,464B sha256 `180ec3e7c9cab3519db8820056f75a4321443fff623b12f5ad98a7cf614f0043`（可复跑；即盲测冻结版，首跑后未改）
- paraphrase6_blind.py 3,206B sha256 `b0635b48…258d9`；run_cell10.py 6,341B
- results.json 282,845B sha256 `443400a1…d7ef`；blind_before.json 251,692B；blind6_first_run.json / blind_after.json 各 256,031B（同哈希，首跑即终版）
- verify_readback.py 4,346B 独立读回 20/20 ALL PASS
