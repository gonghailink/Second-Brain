# OLD-TOPBAR-RETIRE：旧顶栏退役补丁包（待亲看后执行）

图纸行：驾驶舱移动面。只本地、未改共享仓、未推仓、未部署，`price=null`。
状态：**待掌舵人亲看三态截图后裁定**——亲看通过前不执行；本文件只是
备好的执行件，不冒充已退役。

## 前置条件（缺一不执行）

1. 掌舵人亲看 `screenshots-20261224/` 三态（顶边收起/展开/加号锁定）
   并裁「旧顶栏退役」。
2. 顶边包已入仓（commit `bbf8cd98`，2026-12-24 主席亲推回读）——已满足。
3. 执行由主席亲手推仓（共享仓施工归主席席），子席只备件。

## 现物盘点（2026-12-24 只读核对共享仓）

旧顶栏 `#topbar` 在 `public/index.html` 第 85–97 行，`id="topbar"` 全文件
仅 1 处。桌面端（≥768px）`main.css` 已 `display:none`，它本来就只是
移动件。**块内无搜索框**（grep search 命中 0）——旧记录里「SEARCH BRAIN
胶囊」不在现行顶栏，退役不涉及搜索去向。

| 旧顶栏件 | 现行位置 | 顶边是否覆盖 | 退役处置 |
|---|---|---|---|
| 品牌图 + Second Brain 名 | index 86–88 | 把手已有 Nexus Prime 字样 | 随栏隐藏，品牌由把手承接 |
| 团队名 `#topbar-team-name` | index 92，team.js:67 写入 | **未覆盖** | 见下「两件未覆盖」 |
| 状态数 `#topbar-status` | index 93，nav.js:202 / board.js:1101 写入 | **未覆盖** | 见下「两件未覆盖」 |
| 刷新钮 refreshAll() | index 95 | 顶边六项含 Refresh | 已覆盖 |
| 菜单钮 openMenu() | index 96 | 顶边六项含 Settings | 已覆盖 |

底部 `#navbar`（index 625–630，四 tab）与顶边六项前四项重复，但**不在
本补丁范围**：底部导航去留是另一件亲看裁定，不许顺手一起退。

## 两件未覆盖与 DOM 保留理由（硬约束）

团队名与状态数在移动端目前只有旧顶栏一处显示（侧栏移动端隐藏）。
直接删 DOM 还有代码雷：`nav.js:202`
`document.getElementById('topbar-status').textContent = text` **无空守卫**，
删节点即抛错断后续逻辑；team.js:67 与 board.js:1101 有守卫。

因此退役分两阶，本补丁只做第一阶：

- **第一阶（本补丁）**：CSS 隐藏，DOM 全保留。JS 写入照常、无报错、
  团队名/状态数数据面不动，只是移动端不再占 60px 顶栏高度。
  代价明说：这两件信息移动端暂时看不见——亲看时请掌舵人一并裁
  是否接受，或第二阶先行。
- **第二阶（另备件，不在本包）**：把状态数/团队名迁进顶边把手或展开
  面板（把手 label 旁小字），再删 DOM 并给 nav.js:202 加守卫。
  迁完才算真退役；第一阶只是视觉退役，不冒充结构退役。

## 补丁文本（第一阶，一处）

文件：`public/css/mobile-topedge-plus.css`，在现有
`@media (max-width: 767px)` 块内追加（断点与顶边包、main.css
sidebar↔topbar 切换同为 767px）：

```css
  /* Old topbar retired on mobile (visual stage): DOM kept for
     #topbar-status / #topbar-team-name writers; see
     OLD-TOPBAR-RETIRE.md. Desktop already hides #topbar. */
  #topbar {
    display: none;
  }
```

不动 index.html、不动 main.css、不动任何 JS。特异性：`#topbar` 在
main.css 基础规则为 `display:flex`（431 行），本包 CSS 在 index 中
后加载（ai-changes.css 之后），同特异性后者胜；≥768px 区间本规则
不在媒体查询内不生效，桌面原状（本就隐藏）不变。

## 执行后验收（主席亲跑，逐项贴实数）

1. 390×844 重截三态：顶边把手贴最顶边、其下直接是内容区，
   无 60px 旧顶栏、无空白带；展开六项与加号面板照常。
2. 360×800 窄档、768×1024 边界、1280×800 桌面各一截：边界与桌面
   与退役前逐项一致（顶边/加号不出现、侧栏照常）。
3. 控制台 pageerror=0；特别确认 nav.js 状态写入不报错
   （DOM 保留的预期结果，报错即回滚查因）。
4. 顶边 Refresh / Settings 两项实点可用（旧钮的替代去向验真）。
5. 截图交掌舵人亲看，亲看通过才销账；未亲看只算「已执行待验收」。

## 回滚（净退）

删上面追加的 `#topbar { display: none; }` 一段即恢复并存形态，
无数据面影响，与顶边包整体回滚（删两行引用+两文件）互不依赖。

## 自测（本包备件时已跑，见交付报告实数）

锚点唯一性：`id="topbar"` 1 处、`id="navbar"` 1 处、顶栏块内
search 0 处；顶边 CSS 断点 767px 与 main.css 一致；补丁规则在
/tmp 副本模拟追加后括号配平、媒体查询范围正确。未碰共享仓。
