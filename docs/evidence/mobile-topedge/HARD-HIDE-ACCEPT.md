# 驾驶舱移动面硬隐藏 · 集成后验收清单（2026-12-24）

图纸行：驾驶舱移动面。只本地清单，未改共享仓、未部署，`price=null`。
对象：`HARD-HIDE-PATCH.md` 补丁块（`@media (min-width: 768px)` +
`display:none !important`，全注入类 13 + `.open` 三态）追加到仓内
`public/css/mobile-topedge-plus.css` 末尾后，由主席逐项验收。
基线（集成前实查 2026-12-24）：本地 CSS 4,261B、JS 10,228B，
CSS 内 `min-width: 768px` 出现 0 次；三态+三档截图已在
`screenshots-20261224/`（shot-01~06），pageerror 各档 0；
状态仍「已入仓未验收」，本清单过完才许改口。

## 一、集成回读（先于一切截图）

- [ ] 仓内 `public/css/mobile-topedge-plus.css` 尾部含
      `@media (min-width: 768px)` 恰 1 处、`display: none !important`
      恰 1 处，且位于移动 `@media (max-width: 767px)` 块闭合之后。
- [ ] 文件头原 4 类规则（`.sb-topedge/.sb-plus-panel/.sb-plus-btn/
      .sb-panel-scrim{display:none}`）原样保留，未被顺手删改。
- [ ] 移动块内规则零改动：与集成前逐行 diff 只多文件末尾补丁段，
      无其它行增删；`index.html` 两行引用不新增、不改动。
- [ ] 回读证据留痕：commit 号 + 文件字节数 + 尾部片段，
      与本地补丁文本逐字对版（空白差异须明标）。

## 二、静态自测复跑

- [ ] `node test_mobile_topedge_plus.js` 全过（基线 10/10），
      含断点对版 `MOBILE_MAX_WIDTH=767`、`isMobileWidth(767)=true/
      (768)=false`。
- [ ] `HARD-HIDE-PATCH.md` 内嵌自测抽出复跑 5/5：显式 768+
      `!important`、JS 实抽注入类全覆盖、`.open` 三态单列、
      767/768 互补无缝、两条变异（删 `!important`、漏一类）必红。
- [ ] 全包 `!important` 只此一处：CSS 内计数 = 1，
      移动块内为 0（主题覆盖不被堵死）。

## 三、断点外硬隐藏（768×1024 / 1280×800 两档）

每档逐项查 computed style，不只看截图：

- [ ] 13 个注入类 + `.open` 三态 computed `display` 全为 `none`：
      顶边 6（topedge/handle/grip/label/panel/item）、
      加号 6（plus-btn/panel/item/lock/note/file）、遮罩 1（scrim）。
- [ ] 零残留形态：无 0 尺寸塌缩元素冒充隐藏——集成前边界/桌面档
      把手与顶边面板是「0×0 不可见」而非 `display:none`，
      本次必须翻为真 `display:none`，computed 值即证据。
- [ ] 零可点、零占位：把手/「+」坐标处点击穿透到宿主元素，
      页面无横向溢出（`scrollWidth` = 视口宽），宿主布局与
      无本包时一致（桌面侧栏形态不变）。
- [ ] 跨断点展开态：390 宽展开顶边面板（带 `.open`）→ 拉宽到
      768/1280，面板与遮罩立即消失；加号面板同法验一遍。
      拉回 390 恢复原展开态为预期（状态保留口径），不判失败；
      若主席改裁「跨断点自动收起」，另行派 JS 一片，不在本单。
- [ ] 无障碍：断点外 Tab 序不落把手/「+」/面板项，
      无障碍树无注入节点（`display:none` 自动移出，抽查一档即可）。
- [ ] 两档截图重截存 `screenshots-YYYYMMDD/`，与 shot-05/06 对照：
      视觉同样干净，但验收依据是 computed 值，截图只作亲看件。

## 四、移动面不回归（390×844 三态 + 360×800 窄档）

- [ ] 三态与入仓版一致：顶边收起（把手贴顶边、底部「+」在位）、
      展开六项 Home/Memories/Projects/Team/Refresh/Settings、
      加号面板冻结五项、矩阵社交灰显 `Off · reserved` 点击只出
      说明不导航（URL 不变）、两面板互斥、Esc/遮罩关闭。
- [ ] 767 宽（断点内最后一像素）把手/「+」仍显示；
      768 宽全消失——两档各截一图或各记一次 computed，
      证明无空档无重叠。
- [ ] 360×800 窄档无横向溢出、文字不溢出（对 shot-04）。
- [ ] pageerror = 0（各档）；console error 只许静态直服接口类
      （404 等），出现本包 JS 自身报错即不过。
- [ ] 旧顶栏并存形态不变（退役与否仍待掌舵人看图裁，
      本清单不顺带退役、不顺带改 `top:44px` 等既有口径）。

## 五、判定与留痕

- 过：第一至四节全勾，证据（commit/字节/computed 值/截图路径/
  自测输出）逐项落在本文件对应行后或同目录验收记录，
  状态改「硬隐藏已验收」，仍不等于部署上线。
- 不过：任一项红即停，写明卡在哪一档哪一类、computed 实值，
  不许以「截图看不见」垫过 computed 不为 `none`。
- 待补：样本不足（如只验一档）明标待补，不凑过；
  掌舵人亲看三态主图前，移动面整体仍「已入仓未验收」。

## 六、回滚复核（验收不过时）

- [ ] 删 CSS 文件末尾补丁段即净退：回读 `min-width: 768px` 计数
      回 0、文件字节回集成前数、文件头 4 类规则仍在。
- [ ] 回滚后移动三态复截一图确认无损；无数据面影响，
      不动 JS、不动 index 两行引用。
