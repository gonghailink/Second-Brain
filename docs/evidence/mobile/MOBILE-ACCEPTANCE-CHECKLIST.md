# 驾驶舱移动面 · 验收清单（更新版 2026-12-24）

图纸行：驾驶舱移动面。只本地清单更新，未改共享仓、未推仓、未部署，
`price=null`。本件收拢既有验收面（`HARD-HIDE-ACCEPT.md`、
`HOST-CHOICE-SUMMARY.md`、`BG-CARD-DISPOSITION.md`、`INTEGRATION.md`、
`OLD-TOPBAR-RETIRE.md`、`TOPBAR-STAGE2.md`），不新造口径、不预勾
未过项。**当前总判定：已入仓未验收**——本地证据多格已过，亲看两问
与 `--bg-card` origin 未核两格挡验收，任一未清不许改口「已验收」。

## 一、已过格（本地实测证据，不等于亲看验收）

- [x] 顶边+加号入仓：`bbf8cd98`（index 两行引用 + css/js），
      JS 回读字符对版；顶边六项复用 switchTab/refreshAll/openMenu，
      加号冻结五项（矩阵社交灰锁 OFF_RESERVED 只解释不导航、
      相机/照片/视频/文件原生 input、附件不静默丢弃）。
- [x] 硬隐藏入仓+本地验收：`2d96d343` 追加
      `@media (min-width: 768px)` 13 类+`.open` 三态
      `display:none !important`；本地 8/8 截图过
      （`screenshots-20261224-hardhide/` + `hard-hide-report.json`：
      768/1280 computed 全 none、767 显示、跨断点消失、
      移动三态不回归、360 无溢出、pageerror 0）。
- [x] 三态+边界截图：`screenshots-20261224/` shot-01~06
      （390 收/展/加号锁定、360 窄、768 边界、1280 桌面），
      已呈掌舵人亲看（2026-12-24 约 15:09），**裁定未落**。
- [x] 宿主 token 对版+重截：11 token origin 主席亲提 22/22
      ALIGNED，闸门 READY（light accent 底衬 bg 4.74 卡闸、
      surface-2 4.33 明标；dark 6.31/5.31）；宿主四档 24 图
      24/24 pass、pageerror 0、双行恒 58px/单行恒 44px、
      有无团队高差 0、768 全 none（`HOST-CHOICE-SUMMARY.md`）。
      本格只销「token 替身」，不销亲看。
- [x] 自测：`node test_mobile_topedge_plus.js` **11/11**
      （2026-12-24 本地复跑 exit=0，含面板底色钉 `var(--bg)`）。

## 二、挡验收格（未清不许改口）

- [ ] 亲看裁定一：双行 58px（团队名+状态常驻）还是
      单行 44px（状态进展开面板）？宿主深明四档同版式裁。
- [ ] 亲看裁定二：第二阶（团队名/状态迁把手，节点搬家保 id、
      nav.js 补空守卫）与第一阶（旧顶栏视觉退役）同批还是分批？
      施工建议同批备件、分批推仓；旧顶栏 DOM 现未动、写入者未接。
- [ ] `--bg-card` origin 未核：当前 `PENDING_MISSING`
      （`origin-bg-card.json` 不存在，判定器 exit=2、
      `blocks_acceptance=true`）。主席经 gw 纯文本读 origin
      `public/css/main.css` → `extract-bg-card.py` 出件 →
      `bg_card_disposition.py` 判定；销账类（ALIGNED_CLOSE/
      DRIFT_PASS_REGISTER）才清本格，红/换源停报主席，
      不填模板、不猜值、不放宽 4.5 闸。

## 三、裁定后施工验收（未裁不开工）

- [ ] 按裁定版式施工：把手高恒定（58 或 44）、有/无团队
      高差 0、长名 360 截断、768 none，宿主深明重截对照
      24 图同变体，pageerror 0、无横向溢出。
- [ ] 旧顶栏退役：第一阶视觉退役后移动面无双顶栏并存；
      第二阶节点搬家后 `#topbar-team-name`/`#topbar-status`
      写入者零改动实测（team.js/nav.js 真写入显示），
      nav.js 空守卫在场，删旧 DOM 不抛错。
- [ ] 附件真上传端点接通（现只派发 `sb-attachment`/
      文件名追加输入框）；未接前明标半枝，不冒充可上传。
- [ ] i18n：文案入词表（现英文占位），语言切换抽查一档。
- [ ] 集成回读：仓内 css/js 字节+commit 回读对版，
      `index.html` 两行引用恰各 1 处，移动块外零顺手改动。

## 四、判定与留痕

- 过：第二节三格全清 + 第三节逐项证据落行后，状态改
  「移动面已验收」；仍不等于部署上线（部署另走保留域）。
- 不过：任一红停工，写明档位/computed 实值/截图路径，
  不以「看不见」垫过数值不符。
- 待补：样本不足明标待补；矩阵社交开通、收费、通话面
  不在本清单（OFF_RESERVED，保留域四闸另议）。

## 掌舵人定版 2026-12-24 15:44
手机端界面与电脑端类似，只是版面设计不同：同视觉语言（全息深空/大脑星图/玻璃/token/品牌/按钮），布局按端不同（手机顶边+加号，电脑侧栏/浮动导航）。
