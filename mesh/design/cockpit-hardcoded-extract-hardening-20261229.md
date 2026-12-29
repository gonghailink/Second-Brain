# 驾驶舱写死串抽取硬化 stage S1 2026-12-29

判定：待补——抽取/分类两核缺口已补硬化超集并亲测绿，写死串仍未抽取、未入目录、未翻译，混合语言缺口仍 open，`facade_ready=false` 不翻。本地攒批交指挥官统一推，不推仓、不部署、不弹卡。待主席验收，不自销账。

承：index 抽取 stage（278 处/170 串/复用 7/163×11=1,793 待译）与 JS 分类 stage（150 文件/3,120 处/2,136 串）；本件只硬化两核判定面，不编造任何译文、不改 sb434 正本。

## 一、亲读缺口（旧核逐行核）

- 抽取核旧 5,836B：① `existingZhValues` 里的键不验是否在 `existingKeys` 在册，幽灵键也能被复用且 `pendingLocales=[]`，冒充 11 语已齐；② 同一 zh 值挂多个键时静默取迭代首个，复用哪键靠对象序、无具名；③ 入参/出现件/既有表全走直接属性读，敌意 getter 会被触发；④ 首尾空白变体（「发送」/「 发送 」）算两串造双键、复用也对不上。
- JS 分类核旧 5,745B：同形 getter 触发与空白变体双串；出现清单按入参序原样输出，同输入异序输出漂移。

## 二、stage 四件（`push-stage-s1-hardcoded-hardening/src/lib/`，目标主仓 `src/lib/`，取代 s2 两 stage 同名核、只推本版勿双推，同批勿单推测试）

- `cockpit-hardcoded-extract-core.ts` 8,789B `d9e43924…`：自有数据属性读法（顶层/出现件/既有表/数组元素 getter 具名拒不触发）；zh 值键未在册具名 `existing_zh_key_not_registered` 整拒；重复 zh 值多键不静默复用——新造键、11 语 pending 全留、候选键入新字段 `reuseAmbiguousKeys` 具名；出现文本首尾空白归一后去重/复用；既有键重复/空白具名拒。其余口径不变：确定性键、zh 原文、11 语逐条 pending 永不生成译文、批次切分、fail-closed。
- `cockpit-js-hardcoded-classify-core.ts` 6,906B `dfd18ac6…`：同形 getter 具名拒、文本空白归一合串、出现清单按 file/line/context 确定性排序。三类处置口径不变（ui extract、comment/console/internal_key exempt、error/comparison/other review）。
- 测试两件 4,666B `9ea3af15…` + 3,852B `391ba77e…`，各增硬化 1 例。

验证亲跑：四件临时落 sb434（核入 `src/lib/`、测入 `test/unit/` 改导入路）vitest **11/11 绿**（抽取 6/6 含幽灵键拒/歧义具名+空白合一/getter 不触发，分类 5/5 含空白合串+排序+getter 不触发）；临时副本已删、触碰路径 git status 干净；未跑全量 tsc 不冒充全绿，合成入参不冒充远端实数。

## 三、接线序（指挥官照批清单执行）

1. 推本 stage 四件取代 s2 两 stage（远端重对齐勿整件覆盖）；对远端 index/JS 重跑提取喂新核，数与旧件（278/170、3,120/2,136）不符以远端为准具名，歧义复用串逐条具名不静默选键。
2. 163 串×11 语译文供给批次归指挥官派，缺译文不上屏面；`auth.brand` A/B 与同 en 233 白名单仍待裁。
3. 白天 12:00–20:00 指挥官部署回读→逐语抽查截图→主席签字，mixed-language 才清零。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
