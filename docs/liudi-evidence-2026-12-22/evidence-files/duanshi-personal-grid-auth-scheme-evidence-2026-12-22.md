# 军师个人格授权方案证据（2026-12-22，S1 真功能，停刷模板）

James 独立轨 J1「个人格授权分档与真源接线时点」只备方案不代裁，不混指挥官批、不堵指挥官波，终裁归 James。不部署、不接真源。

## 实物（驾驶舱 files/）
- 核心 `duanshi-personal-grid-auth-scheme-core.mjs` 7,598B sha256 `530599f3`：授权四档（默认关/仅公开/本人授权/本人授权+案例回流，全档默认关）、逐项授权登记 10 字段（用途/范围/到期/可撤销/本人授予）、撤销过期失效规则、真源接线时点三选项（最严最后建议非裁定/先公开档/不接）、脱敏聚合边界（原始永不出售永不离本人层、最小队列 null 不垫数）、合成 8 场景评估器、校验器拒默认开启/原始出售/混指挥官批/自代裁/金额/售卖/冒称生产。分档与材料类实读现行个人格核心 `duanshi-personal-grid-core.mjs` 防漂移。
- 方案件 `duanshi-personal-grid-auth-scheme-2026-12-22.json` 5,548B sha `daedd7a6`（核心实跑生成，拟产件名与补备序登记一致）。
- 验证 `verify-duanshi-personal-grid-auth-scheme.mjs` 3,361B sha `3ee5cd85`：实跑 **24 pass / 0 fail**，追加后回读复跑仍 24/0；回归现行个人格核心 verify 26/0 未破。
- 界面节 `duanshi-personal-grid-auth-scheme-section.html` 1,568B 已追加进驾驶舱 1 处，真按钮+localStorage。

## 合成场景（明标合成，非真用户）
默认关取公开材料拒；公开档取公开言论入、封顶降档草稿；公开档取本人自述档位不足拒；本人自授自述入、封顶草稿；第三方代授拒；撤销/过期后材料逐名失效待补；红线源（泄露数据）整单拒。

## 守卫自查
追加前 `chair-pre-append-guard.mjs duanshi-personal-grid-auth-scheme <脚本>` pass exit 0；追加后驾驶舱 5,032,711B（并行增长，报告时重数）、本节 1 处、重复元素 id 0、坏锚点 0。

## 边界照实
`ruling=null`、`amount=null`、`executed=0`、`productionReady=false`，未部署、不接真源、无真用户数据；军师 API 不外卖；截图未做（装机须批准）。

待 James 裁：授权分档取舍、真源接线时点、脱敏聚合最小队列与用途。个人原始数据永不出售已定不重裁。指挥官只备方案验收实物，不代裁个人格项。
