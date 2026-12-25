# 意义引擎全语言翻译网关第九格证据（2026-12-25）

只本地，未推仓、未部署、未接 gw 总线/阿拉丁，price=null、sellable=0、真数未翻。主席亲推建议：`executor/semantic/multilingual-gateway9-evidence.md` + `multilingual_gateway9.py`。

## 做法（第八格盲测漏检类，通用机制修复）
- **闲在家里类 → 失业**：银行词（闲在家里/赋闲在家/待业在家/家里蹲/蹲在家里/没事干，en idle at home、id menganggur di rumah、ur گھر بیٹھے、bn ঘরে বসে আছে、hi घर बैठे、de/ja/ko/es 对应说法）+ 新增组合模式 idle+home（闲/赋闲/待业/蹲/menganggur/diam/بیٹھے/বসে/बैठे/暇/놀고 × 家里/在家/di rumah/گھر/ঘরে/घर/zu hause/家に/집에서/en casa），未见组合（整天蹲家里、闲着待在家里、家にいて暇）也能触发；只有闲没有家锚不触发。
- **无工作否定扩组**：neg 组扩 bn ছাড়া/বিহীন、ur بغیر、id tanpa；work 组扩 bn কাজকর্ম/কাজ、ur کام、id kerja/pekerjaan、zh 事干，neg+work 组合触发 কাজকর্ম ছাড়া/কাজ বিহীন/tanpa kerja/没个事干 类。
- **居民词 → 人口**：people 组扩 zh 居民/常住（第八格只有居民数，多少居民永不触发）、bn বাসিন্দা/মানুষ、ur باشندے/رہائشی/لوگ、id penduduk/warga/orang、hi निवासी、pt moradores、en inhabitants；count 组扩 zh 一共/总共、bn কতজন/মোট、ur کتنے/کل、id berapa/jumlah、hi कुल；银行词多少居民/常住人口/কতজন বাসিন্দা/کتنے باشندے/berapa penduduk/कितने निवासी 等同步。people+count 任意组合触发人口。
- **抑制守卫保留**：指标概念在场时人口读法被抑制——闲在家里的人有多少、德国居民里没活干、中国居民平均寿命均不被人口抢走（开发集+盲测守卫实测）。

## 实数（384 条目、62 源）
- **新盲测 blind5**（代码冻结 sha256 `ee78a7e9…` 后才定义，25 查询：闲置类 13 + 无工作否定 3 + 居民类 8 + 守卫 3（意图重叠计数），未据此调参，首跑即盲测数，blind5_first_run.json 留档）：Recall@5 **0.552 → 0.888**，Recall@10 0.5952→0.9067，MRR 0.588→0.888，Precision@5 0.296→0.408。逐语言 zh 0.5143→1.0、ja 0→1.0、bn 0.45→1.0、id 0.5333→1.0、hi 0.9→1.0、ur 0.9333→1.0、de 1.0 持平；居民意图 germany/india 1.0、japan 0.64→0.84；闲置意图 china 0.4→0.8、germany 0.2→0.8、japan 0.3333→1.0。
- **回归无回退**：main13 **1.0**、blind13 **1.0**、paraphrase2 **0.8974**、blind3 **0.9** 与第八格持平；blind4（已曝光）0.9→**1.0**，第八格三漏检（闲在家里/কাজকর্ম ছাড়া/多少居民）全闭合。
- 盲测漏检如实保留、未据此调参：ko「일 없이 집에서 지내는」未触发（없이/일 未入 neg/work 组，Recall@5 0）、en「stay home idle」未触发（home 组只有 at home，Recall@5 0）、pt「Quantos moradores vivem…」被 life_expectancy 模式抢走（vivem+quantos 先触发寿命、人口被抑制，Recall@5 0.2）。下一格修 ko 否定/工作词、en home 变体、pt moradores 居民优先，须用新盲测验收。
- 开发集：中国闲在家里的人有多少触发 unemployment 且 ilostat 居首；bn কাজকর্ম ছাড়া 触发 unemployment；德国一共有多少居民触发 population 且 worldbank 居首；德国居民失业的人多吗只触发 unemployment 不触发 population。时延约 275–277ms/查询（16 变体全扫，倒排索引格未并入本格）。

## 缺口与诚实边界
- 16 语言 20 概念，离「所有语言」还远；词典仍人工 curated 种子，无机器翻译、无 embedding（DEGRADED 未冒充）；语料 384 条英文为主，母语条目面薄，靠翻译网关变体命中英文证据，原文证据语言标签照带。
- idle+home 假设失业语境，休闲说法会误触发（开发集「周末闲在家里看电视」触发 unemployment，如实记录未修）；复合意图（同时问人口与指标）仍丢人口概念，未测。
- 未接 gw 总线统一检索门、未送阿拉丁、未部署；不冒充全语言完美。下一格：ko 없이/일 与 en stay-home 类 + pt 居民优先（新盲测验收）→ 倒排索引并入降时延 → 母语语料扩容 → embedding 恢复混合召回 → gw 检索门（部署保留域）。

## 实物
- multilingual_gateway9.py 6,660B sha256 `ee78a7e97412074d7316bc8b704ff0a7096029e25446b0ec0721856a3333e9ff`（可复跑；即盲测冻结版，首跑后未改）
- paraphrase5_blind.py 3,172B sha256 `be83e77e…a67c07`；run_cell9.py 5,908B
- results.json 278,204B sha256 `10f67b8e…48cfd8d8f`；blind_before.json 256,169B；blind5_first_run.json / blind_after.json 各 255,571B（同哈希，首跑即终版）
- verify_readback.py 独立读回 15/15 ALL PASS
