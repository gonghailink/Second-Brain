# 驾驶舱移动面 · 亲看包深明四档汇总（2026-12-24，待亲看裁）

图纸行：驾驶舱移动面。旧顶栏退役第二阶（团队名 + 状态数迁顶边把手）
亲看材料总汇总：**深/明 × 双行58px/单行44px = 四档**，每档同六变体，
共 **24 图**。只本地、未改共享仓、未推仓、未部署，`price=null`；
未亲看不算验收，不冒充已迁移（旧顶栏 DOM 未动，team.js/nav.js
写入者未接）。本页只汇总指路，细节正本：`HANDLE-CHOICE.md`（二选一）、
`HANDLE-LIGHT-PREP.md`（明色）、`TOPBAR-STAGE2.md`（设计）。

## 四档总览

| 档 | 版式 | 主题 | 图 | 量测报告 |
|---|---|---|---|---|
| A | 双行 58px（副行常驻） | 深色 | tl-01…06 | `screenshots-20261224-two-line/two-line-report.json` |
| B | 单行 44px（状态进面板） | 深色 | sl-01…06 | `screenshots-20261224-single-line/single-line-report.json` |
| C | 双行 58px | 明色 | lt-01…06 | `screenshots-20261224-light/light-report.json` |
| D | 单行 44px | 明色 | ls-01…06 | 同上（双单行同报告） |

一句话区别不变：双行多占 14px 换团队名+状态数常驻可见；
单行不增高，状态数收起态不可见、展开面板顶部一行。

## 24 图并排（同行同变体，四档对照）

| 变体 | A 深·双行 | B 深·单行 | C 明·双行 | D 明·单行 |
|---|---|---|---|---|
| 收起·有团队 390×844 | [tl-01](screenshots-20261224-two-line/tl-01-390x844-collapsed-team.png) | [sl-01](screenshots-20261224-single-line/sl-01-390x844-collapsed-team.png) | [lt-01](screenshots-20261224-light/lt-01-390x844-collapsed-team.png) | [ls-01](screenshots-20261224-light/ls-01-390x844-collapsed-team.png) |
| 展开六项 390×844 | [tl-02](screenshots-20261224-two-line/tl-02-390x844-expanded.png) | [sl-02](screenshots-20261224-single-line/sl-02-390x844-expanded.png) | [lt-02](screenshots-20261224-light/lt-02-390x844-expanded.png) | [ls-02](screenshots-20261224-light/ls-02-390x844-expanded.png) |
| 加号锁定 390×844 | [tl-03](screenshots-20261224-two-line/tl-03-390x844-plus-locked.png) | [sl-03](screenshots-20261224-single-line/sl-03-390x844-plus-locked.png) | [lt-03](screenshots-20261224-light/lt-03-390x844-plus-locked.png) | [ls-03](screenshots-20261224-light/ls-03-390x844-plus-locked.png) |
| 无团队 390×844 | [tl-04](screenshots-20261224-two-line/tl-04-390x844-noteam.png) | [sl-04](screenshots-20261224-single-line/sl-04-390x844-noteam.png) | [lt-04](screenshots-20261224-light/lt-04-390x844-noteam.png) | [ls-04](screenshots-20261224-light/ls-04-390x844-noteam.png) |
| 长名截断 360×800 | [tl-05](screenshots-20261224-two-line/tl-05-360x800-long-truncate.png) | [sl-05](screenshots-20261224-single-line/sl-05-360x800-long-truncate.png) | [lt-05](screenshots-20261224-light/lt-05-360x800-long-truncate.png) | [ls-05](screenshots-20261224-light/ls-05-360x800-long-truncate.png) |
| 断点外 768×1024 | [tl-06](screenshots-20261224-two-line/tl-06-768x1024-boundary.png) | [sl-06](screenshots-20261224-single-line/sl-06-768x1024-boundary.png) | [lt-06](screenshots-20261224-light/lt-06-768x1024-boundary.png) | [ls-06](screenshots-20261224-light/ls-06-768x1024-boundary.png) |

亲看捷径：先看第一行四张（收起态日常形态，深明各一对），
基本可裁版式；其余五行是边界核对（展开/锁定/无团队/截断/断点）。

## 四档共同实测数（2026-12-24 本地实跑）

- 24 图全 pass、pageerror 全档 0、无横向溢出（深色两套各 6/6、
  明色 12/12；明色 `--selftest` 6/6）。
- 把手高：双行移动档恒 **58px**、单行恒 **44px**，深明一致；
  有/无团队高差四档均 **0px**（不跳高）。
- 768 断点外：四档把手/加号均 `display:none`（硬隐藏，
  与 `HARD-HIDE-ACCEPT.md` 验收口径一致）。
- 明色小字对比度六对全 ≥4.5（副行弱化色/白底 8.02 等，
  明细见 `HANDLE-LIGHT-PREP.md`）；明色 body 计算背景
  `rgb(246,247,251)`，非深色冒充。
- 图件实数：深双行 6 图 402,079B、深单行 6 图 418,773B、
  明色 12 图 827,290B（本地 `du` 实测）。

## 诚实边界

- 内容区/输入行占位替身；深色 token 本地近似、明色色板本地近似，
  **均非宿主主题实物**——集成验收须以宿主深/明 token 重截三态，
  本包只判版式与弱化色可读性。
- 两版沿用旧 id `#topbar-team-name` / `#topbar-status`（节点搬家，
  写入者零改动，仅 nav.js 补一行空守卫）；裁定后按
  `TOPBAR-STAGE2.md` 施工清单由主席执行，本包不执行。
- 移动面整体仍「已入仓未验收」：三态主图亲看、旧顶栏退役裁定
  均未落，本汇总不替代。

## 待亲看裁（两问，一句话即可）

1. **双行 58px**（信息常驻）还是 **单行 44px**（状态进面板）？
   （深明四档同版式，不分主题裁。）
2. 第二阶（迁把手）与第一阶（旧顶栏视觉退役，`OLD-TOPBAR-RETIRE.md`）
   **同批**还是**分批**？（施工建议：同批备件、分批推仓、截图一次看全。）
