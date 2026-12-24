# 十九项进顶边 · 设计（2026-12-24）

图纸行：驾驶舱移动面。只本地设计，未改共享仓、未推仓、未部署，
`price=null`。**状态：DESIGN_ONLY_NOT_WIRED**——现行顶边展开仍只有
六项快捷（Home/Memories/Projects/Team/Refresh/Settings），十九项
尚未进顶边，不冒充已实现、已验收或已上线。

承掌舵人定版：点最上面 Nexus Prime 横条（把手）弹出其它功能栏目；
手机与电脑类似，只是版面设计不同——同视觉语言（全息深空/发光大脑
星图/玻璃/token/品牌），手机版面为顶边展开 + 底部加号。矩阵社交
住底部「+」面板灰锁（OFF_RESERVED），**不进顶边**，防双门。

## 一、面板结构（展开态）

```
┌ Nexus Prime 横条（把手，44/58px 待亲看裁）──────┐
│ 快捷行（现行六项，图标+文字横排可横滑）            │
│ MAIN        大脑研判        5 项  [展开/收起]      │
│ WORKSPACE   协同工作        3 项                   │
│ DATA        数据市场        3 项                   │
│ ACCOUNT     账号会员        4 项                   │
│ SYSTEM      系统管理        4 项（权限显隐见三）   │
│ 面板内说明行（锁/未接线点按时在此解释，不弹窗）    │
└──────────────────────────────────────────────────┘
```

- 快捷六项与十九项分开计数：六项是现行已接线去向的快捷行，
  十九项是功能栏目本体；不许以 6+19=25 冒充栏目数，也不许以
  六项冒充十九项全覆盖。
- 五组手风琴，同时只开一组（max_open=1）：点组头开该组、自动收
  旧组；再点同组头收起。默认展开 MAIN，其余收起，用户上次展开组
  本地记忆（服务端偏好后置，不在本片）。
- 面板最高 62dvh，组内列表面板内滚动，不推挤底部输入框、不抢
  星图手势；360px 宽无横向溢出，长标签截断但 aria-label 全称。
- 每行：图标（Tabler 同系）+ 英文标签（默认英文，i18n 键
  `nav19.<id>`）+ 门态徽标（Locked/Reserved/Internal/Admin/
  price=null 按需明标）；触控高 ≥44px，文字 ≥11px。
- 视觉只读宿主 token（--bg/--surface-2/--line/--text-primary/
  --accent-soft 等），面板底色钉 var(--bg)；不自创色板、不搞五组
  彩虹色，组别只靠图标+文字区分。深明同值、对比度 ≥4.5 同闸。
- 与加号互斥、Esc/遮罩/再点横条三路关闭、aria-expanded/
  aria-controls 同步，沿现行状态机不另造。

## 二、十九项逐项（5+3+3+4+4）

| 组 | id | 标签 | 图标 | 门态 |
|---|---|---|---|---|
| MAIN | brain | Brain | ti-brain | 公开 |
| MAIN | semantic | Semantic | ti-search | 公开 |
| MAIN | guanshi | Guanshi | ti-radar | 团队内部 |
| MAIN | junshi | Junshi | ti-swords | 团队内部 |
| MAIN | charts | Charts | ti-chart-line | 公开 |
| WORKSPACE | collab | Collab | ti-message-circle | 公开 |
| WORKSPACE | work-orders | Work Orders | ti-clipboard-list | 公开 |
| WORKSPACE | notifications | Notifications | ti-bell | 公开，未读徽标 |
| DATA | collection | Collection | ti-stack-2 | 内部 |
| DATA | data-market | Data Market | ti-store | price=null 只看不可买 |
| DATA | developers | Developers | ti-code | 审核开 |
| ACCOUNT | account | Account | ti-user-circle | 公开 |
| ACCOUNT | membership | Membership | ti-crown | price=null |
| ACCOUNT | data-sovereignty | Data Sovereignty | ti-shield-check | 公开 |
| ACCOUNT | health | Health | ti-heartbeat | 公开 |
| SYSTEM | admin | Admin | ti-shield-lock | 管理员 |
| SYSTEM | audit | Audit | ti-list-search | 管理员 |
| SYSTEM | backup | Backup | ti-archive | 管理员 |
| SYSTEM | call | Call | ti-phone | OFF_RESERVED 灰锁含管理员 |

图标名承侧边栏五组图标清单（Tabler 同系）；new-tabler 名施工时
逐个验 webfont 字形，缺字形换同义名回填，不留空框。

## 三、门态与点按行为（fail-closed，不假导航）

- 路由已核实且门开：先关面板再导航（沿现行 navigate 序），
  去向只复用宿主既有函数/注册表 destination，不新造平行路由。
- 门关/灰锁（Call OFF_RESERVED、Data Market/Membership
  price=null、Developers 未审核）：行可见灰显带徽标，点按只在
  面板说明行解释状态，永不导航、永不开房、永不进购买。
- 权限行（Admin/Audit/Backup）：普通用户整行不生成，管理员
  超集同路可见（与电脑端同界面同流程）；Guanshi/Junshi/
  Collection 团队内部态同理按成员身份显隐。
- 路由未核实项：施工前逐项核宿主实物 destination 并登记注册表；
  未核实不许先上可点行冒充已通——要么不生成，要么明标未接线
  且点按只解释。二选一由主席施工时裁，本设计不预设假去向。

## 四、施工切片（主席令后逐片，片片可回滚）

- S1 注册表数据：十九项 id/组/图标/门态进导航注册表单一真相，
  与电脑侧栏同源同序；新栏目无组无门测试红。
- S2 手风琴渲染：顶边面板加五组结构 + 快捷行保留，状态机扩
  openGroup（max_open=1），自测覆盖互斥/三路关闭/aria。
- S3 门态显隐：两账号（普通/管理员超集）逐行对单，灰锁点按
  只解释，price=null 明标。
- S4 路由接线：逐项核 destination 后接线，未核实项按三裁定，
  点行直达逐项真点证据落行。
- S5 截图验收：390/360/767/768 四档深明两主题，展开五组各一图，
  pageerror=0、无溢出、768 硬隐藏不回归；亲看裁把手 44/58 后
  按版式重截。

## 五、验收（全未勾，勾齐才许改口）

- [ ] 十九项 19/19 逐行可见（权限行以管理员账号验、普通验隐藏）
- [ ] 点 Nexus Prime 横条展开、再点收起，与加号互斥不遮挡
- [ ] 五组手风琴 max_open=1，面板 ≤62dvh 内滚动不推输入框
- [ ] 灰锁/price=null 点按只解释不导航，矩阵社交不在顶边
- [ ] 路由逐项真点 19/19 或未核实项明标处置，无假导航
- [ ] 双端同视觉对照（同 token/品牌/玻璃），768 桌面零漏出
- [ ] 亲看通过（把手双行 58/单行 44 裁定后重截对照）

不过判：六项冒充十九项、灰锁可导航、手机自创色板、桌面漏出
顶边、点行假跳/死钮无解释——任一退回。验收过仍不等于部署上线。
