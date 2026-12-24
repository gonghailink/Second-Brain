# 顶边居中「🧠Nexus Prime中心」截图验收

图纸行：驾驶舱移动面。只本地、未推仓、未部署，`price=null`。
**本地截图验收过 ≠ 亲看验收 ≠ 已部署上线。**

## 掌舵人定版（2026-12-24 15:50）

- 最上面的 Nexus Prime 横条设置居中，改为「🧠Nexus Prime中心」。
- 也就是有个大脑图标和文字，并居中。
- 点横条弹出其它功能栏目（承 15:47 问答）。

## 落地实物

- `public/js/mobile-topedge-plus.js` 10,238B，sha256 `7d8c881f…e856d`：
  把手标签逐字 `<span class="sb-topedge-label">🧠Nexus Prime中心</span>`，
  旧标签「Nexus Prime」无残留。
- `public/css/mobile-topedge-plus.css` 5,680B，sha256 `87078712…e9f2`：
  把手改 `display:grid; grid-template-columns:1fr auto 1fr`，
  grip `justify-self:start`、chevron `justify-self:end`、标签
  `text-align:center; white-space:nowrap`。
- 抓出的真问题：原 flex + `flex:1;text-align:center` 只居中
  「剩余空间」，左 grip 36px 与右 chevron 宽度不等，标签中心
  偏离横条中心（半个宽度差）；grid 三列才与两侧宽度无关地
  真居中。自测闸先红后绿，未改测凑绿。

## 截图验收（真 CSS/JS，非原型复刻）

`brain-center-screenshot.cjs` 13,221B：本地静态台加载真
`public/css/mobile-topedge-plus.css` + 真
`public/js/mobile-topedge-plus.js`，宿主 token 取
`host-tokens.json`（origin 对版件）；台面只有最小
`#main-panel` + composer，`.ti` 图标字体以 18px 等宽桩近似，
标签/DOM/CSS 全来自真文件。量测：标签文本 Range 矩形中心
vs 把手矩形中心偏差，容差 ≤1px。

| 图 | 档 | 字节 | 偏差px | 把手高 | 判定 |
|---|---|---:|---:|---:|---|
| bc-01-dark-390x844-collapsed.png | 深 390 收起 | 40,125 | 0 | 44 | pass |
| bc-02-dark-390x844-expanded.png | 深 390 点开 | 60,626 | 0 | 44 | pass，面板开、aria-expanded=true、六项 |
| bc-03-light-390x844-collapsed.png | 明 390 收起 | 39,356 | 0 | 44 | pass |
| bc-04-light-360x800-collapsed.png | 明 360 窄档 | 38,529 | 0 | 44 | pass，无横向溢出 |
| bc-05-dark-767x1024-boundary.png | 深 767 断点内 | 46,659 | 0 | 44 | pass |
| bc-06-dark-768x1024-hidden.png | 深 768 断点外 | 35,681 | 0 | 0 | pass，display:none 硬隐藏 |

图在 `screenshots-brain-center/`，报告
`screenshots-brain-center/brain-center-report.json` 8,038B，
`verdict=PASS_LOCAL`，六图 pageerror 全 0，源文件 sha256
登记在报告内（图后改源即闸红，防旧图冒充现版）。
亲眼核 bc-01/02/03：粉色大脑图标 +「Nexus Prime中心」
居中，左 grip、右 chevron，展开六项
Home/Memories/Projects/Team/Refresh/Settings。

## 机器闸

- `node brain-center-screenshot.cjs --selftest` 4/4。
- `check_brain_center.py` 3,834B + `test_check_brain_center.py`
  2,269B（5 测：旧标签、flex 退回、偏差超容差、price 非
  null 必红）。
- 既有 `node test_mobile_topedge_plus.js` 回归见交付报告。

## 诚实边界

- 本地静态台 + 图标桩，非真机、非生产构建；大脑图标为
  emoji 🧠，真机字体渲染以亲看为准。
- 挡验收格不变：亲看两问（双行 58px/单行 44px、同批/
  分批）、十九项未全进顶边（现展开六项）、`--bg-card`
  origin `PENDING_MISSING`。
- 入仓/部署须主席亲手，本文不冒充已入仓已上线。
