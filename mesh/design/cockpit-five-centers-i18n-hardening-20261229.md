# 驾驶舱五中心 i18n 本地施工核查（S1 2026-12-29）

判定：待补——本地硬化 stage 已施工亲测 8/8，未推仓未部署，
facade_ready=false 不翻。真数格未翻（本地准备）。

## 亲读实况

- i18n12 stage 五中心件 6,075B：标签走 `t('cockpit.center*')`，
  缺失/未命中回退中文核标签；词表在同 stage i18n.js
  `I18N_COCKPIT_FIVE_CENTERS`，12 语 × 6 键（五中心+锁定题），
  合并 IIFE 注入各语 `cockpit` 段。亲测词表完整：12 语齐、
  每语恰 6 键、值非空不回显键、zh 五值与核 LABELS 逐字相等。
- sb434 正本 i18n.js 无五中心词表（grep 0）、无五中心件——
  未入仓属实，部署前远端重对齐。
- 三份 i18n.js stage 分叉具名：i18n12 937,981B / langbtn
  939,804B（超集，含一按钮+五中心表）/ auth-brand 932,241B
  （只有 auth.brand 两行，**无五中心表无 keyPlaceholder 表**）。
  指挥官推仓只推合并超集，勿以 auth-brand 版覆盖丢五中心词表。

## 缺口与施工

旧 labelFor/lockedTitle 可穿三处：t() 抛错崩 render（boot 即死）、
t() 回空白串上屏空标签、未知 id 回 undefined 作 textContent。
新 stage `push-stage-s1-five-centers-i18n/`（取代 i18n12 同名
五中心件只推本版，i18n.js 词表不改、不编造翻译）：

- `public/js/cockpit-five-centers.js` 6,381B `dd91137d`：
  translateOr 统一 try/catch + trim 非空 + 不回显键才用译文，
  否则回退核标签；未知 id 回 id 本身（hasOwnProperty 判，
  constructor 不误认）。
- `scripts/test-five-centers-i18n.mjs` 4,042B `6a8226c3`：
  词表完整性、zh 对版、无 t/抛错/空白/回显/非串回退、
  本地化值逐字用、未知 id、DOM stub 渲染锁定题本地化+硬闸，
  亲跑 **8/8 PASS exit0**，node --check 绿。

具名未动：display stage nav aria-label 写死英文 'Five centers'
无词条，补 12 语须供给不编造，待指挥官派供给后同轮接 t()。

## 卡点

指挥官推仓：五中心件本版 + i18n.js 合并超集（langbtn 为底
并 auth.brand 两行）远端重对齐勿整件覆盖 → 白天 12:00–20:00
部署回读切语五标签+锁定题 → 截图矩阵。硬闸不变：sellable=0、
charging=false、price=null、purchasable=false、三锁 0/19、
真数 0/118、facade_ready=false。
