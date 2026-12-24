# TOPBAR-STAGE2：状态数+团队名迁顶边把手设计（待亲看）

图纸行：驾驶舱移动面。只本地设计、未改共享仓、未推仓、未部署，`price=null`。
状态：**待掌舵人亲看裁定**——本件是第二阶设计稿，不冒充已迁移。
前置：第一阶视觉退役见 `OLD-TOPBAR-RETIRE.md`（CSS 隐藏 `#topbar`、DOM 保留）；
第二阶把两件未覆盖信息迁进把手后，才删旧顶栏 DOM，算真退役。

## 现物（2026-12-24 只读核对共享仓）

旧顶栏 `#topbar`（`public/index.html` 第 85–97 行）两件未覆盖：

| 件 | 节点 | 写入者 | 守卫 |
|---|---|---|---|
| 团队名 | `#topbar-team-name`（index 92，初始 `display:none`） | `team.js:67` `renderTeamName()`，与侧栏 `#sb-team-name` 同循环写 | 有（`if (!el) continue`） |
| 状态数 | `#topbar-status`（index 93，`data-i18n="nav.statusEmpty"`） | `nav.js:202` `updateStatus()` 写 textContent；`board.js:1101` 写 title（Worker host） | nav.js **无**；board.js 有 |

语义要点（迁移不能丢）：
- 团队名注释明说：侧栏手机宽度隐藏，成员在手机上靠这一行才知道自己
  分享进哪个团队。`TEAM_MODE` 关或无名时必须隐藏，残留旧名会指向
  已无成员的团队（team.js 注释原意）——迁后隐藏逻辑原样保留。
- 状态数是记忆计数文案（空=`nav.statusEmpty`，有数=`nav.statusCount`
  复数形），title 挂 Worker host 供分辨生产/本地。文案随语言变长，
  把手里必须截断，不能撑高把手。
- 把手现结构（`mobile-topedge-plus.js` buildTopEdge）：
  `grip(36×4) + .sb-topedge-label「Nexus Prime」(flex:1) + chevron`，
  min-height 44px，整钮点击展开六项，`aria-label="Expand top functions"`。

## 迁移方案三选一

### A. 节点搬家（推荐）：原节点移入把手，id 不变

把手构建时（或集成补丁里）把 `#topbar-team-name`、`#topbar-status`
两个现节点 `appendChild` 进把手副行容器。写入者三处全部按 id 查找，
搬家后照常命中，**team.js / board.js 零改动**；只有 nav.js:202
补空守卫（删 DOM 前的保险，与搬家无关、迟早要补）。

- 优点：单一真相，数据面零分叉；隐藏/文案/title 逻辑全继承；
  回滚=节点搬回或删迁移段。
- 注意：节点在 index 里仍写在 `#topbar` 内、JS 运行时搬走——
  桌面端把手 `display:none`（硬隐藏后），节点随把手隐藏，
  桌面信息由侧栏 `#sb-team-name` / `#sb-status` 承接，不受影响；
  但「DOM 位置与源码位置不一致」要在代码注释写明，防后人困惑。
  更干净的变体 A2：集成时直接把两节点写进 index 的把手占位区、
  `#topbar` 块整删——需把手容器在 index 有静态锚点，与现行
  「JS 全构建」形态冲突，改动面更大，列备选不推荐首选。

### B. 新节点+写入者扩列

把手内新建 `#topedge-team-name` / `#topedge-status`，
team.js 循环扩到三 id、nav.js/board.js 各加一写。

- 缺点：三处写入者全改、两份状态文案长期双写易漂移
  （一处漏改即移动/桌面不一致）；收益仅 DOM 位置直观。不推荐。

### C. MutationObserver 镜像同步

把手副行监听旧节点变化抄文本。旧 DOM 不能删，第二阶目的落空，
且多一层观察器。**否决**，只记录防重提。

**推荐 A**：改动面最小（把手 JS 一段搬家 + CSS 副行 + nav.js 一行守卫），
与「接口即漏点」一致——不新增数据通道，只换显示位置。

## 把手版式（待亲看二选一）

### 版式一：双行把手（推荐）

```
┌─────────────────────────────────────┐
│ ▬▬▬  Nexus Prime                 ⌄  │
│      团队名 · 状态数文案…            │
└─────────────────────────────────────┘
```

- 第一行不变：grip + Nexus Prime + chevron。
- 第二行副行：团队名（有才显）+ 分隔点 + 状态数，12px、
  `color:var(--text-secondary)` 类弱化色，单行省略号截断，
  左对齐与 label 对齐（padding-left 对齐 grip 之后）。
- 把手高度 44px→约 58px，仍比旧顶栏 60px+内容区双占省；
  团队名为空时副行只剩状态数，高度不跳变（副行常驻、内容增减）。
- 整钮仍是展开触发，副行不单独可点；`aria-label` 补状态摘要
  由写入时同步（可选，见验收项）。

### 版式二：单行挤压

`Nexus Prime · 团队名` 一行，状态数进展开面板顶部一行。

- 把手保持 44px 最矮；代价状态数收起态看不见，
  与旧顶栏「常驻可见」语义降级。掌舵人若嫌双行占高选此版。

两版共同约束：≤767px 才存在（同顶边包断点）；safe-area 顶部内边距
保留；reduced-motion 不受影响（无新动画）；长团队名/长语言文案
截断不换行、不撑高；深浅主题走现有 token，不新增色板。

## 施工清单（亲看裁定后主席执行，子席只备件）

1. `mobile-topedge-plus.js` buildTopEdge：label 改双行容器，
   构建后把 `#topbar-team-name`、`#topbar-status` 移入副行
   （节点不存在时静默跳过，桌面/旧页不报错）；注释写明搬家理由。
2. `mobile-topedge-plus.css`（@media ≤767px 内）：副行样式、
   截断、弱化色；旧节点原 `.topbar-team/.topbar-status` 类样式
   在 main.css 的定义迁后是否命中把手内节点须核对——不命中则
   在本包 CSS 内给副行子元素补齐，不改 main.css。
3. `nav.js:202` 补空守卫（与 board.js 同形）：
   `const ts=document.getElementById('topbar-status'); if(ts) ts.textContent=text`。
4. 第一阶 `#topbar{display:none}` 已执行的前提下，删 index
   `#topbar` 整块（85–97 行）——**删前确认两节点已被搬走**
   （搬家在 JS 运行时，源码删块会把节点源头删掉！）
   ⚠️ 关键顺序：方案 A 运行时搬家依赖节点先存在于 DOM。
   删源码块前必须二选一：(i) 两节点源码改放把手锚点区（A2），
   或 (ii) JS 改为「节点不存在则按 id 新建」再搬。
   推荐 (ii)：buildTopEdge 内 `getElementById(...) || 新建同 id 节点`，
   源码删块与 JS 顺序解耦，任何一端先落地都不报错。
5. 刷新/菜单两钮随块删除（顶边六项 Refresh/Settings 已覆盖，
   第一阶已验）；品牌图随块删除（把手 Nexus Prime 承接）。

## 验收（逐项贴实数，截图亲看才销账）

1. 390×844 三态重截：把手双行（或裁定版式）、团队名+状态数可见、
   展开六项、加号锁定；旧顶栏无残影、无空白带。
2. 团队名三态：有团队显名 / 无团队只剩状态数 / 移除最后成员后
   名字消失不残留（team.js 语义回归）。
3. 状态数两态：0 条空文案 / 有数复数文案；长文案截断不撑高；
   title host 悬停（桌面验证 title 写入仍命中）。
4. 360×800 窄档不溢出；768×1024 / 1280×800 桌面与迁移前一致
   （侧栏团队名/状态数照常，把手不出现）。
5. 控制台 pageerror=0；特别验 nav.js updateStatus 在节点
   搬家/新建两种路径下均不报错。
6. 截图交掌舵人亲看；未亲看只算「已执行待验收」。

## 回滚

- 迁移段（JS 搬家+CSS 副行）整删即回第一阶形态（旧顶栏隐藏、
  两信息移动端不可见）；index 删块的回滚是恢复 85–97 行块
  （git 历史取回），与迁移段回滚互不依赖。
- nav.js 守卫保留不回滚（纯加固）。

## 待掌舵人裁（亲看时一并）

1. 版式一双行（58px，信息常驻）还是版式二单行（44px，状态进面板）？
2. 第二阶与第一阶同批执行，还是第一阶先亲看、第二阶随后？
   （同批省一轮截图；分批每步可单独回滚。主席建议：同批备件、
   分批推仓，截图一次看全。）
