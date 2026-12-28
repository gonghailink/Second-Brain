# 驾驶舱Jarvis截图准备 S1 2026-12-28

判定：截图路径在位但旧图不能证现貌；双协议核已落仓、UI接线欠；未部署、不冒充截图、facade_ready=false、sellable=0、charging=false。待主席验收，不自销账。

## 截图路径亲核（只读）
- 旧图：`mesh/design/cockpit-jarvis-latest-20261227/screenshot.png` 194,181B，sha256 `04a6c601f…a62`，与同目录 evidence.json 登记对版。
- evidence 已陈旧：app.js 实盘 180,562B vs 登记 80,189B；index.html 23,000B vs 22,214B；test_cockpit.py 161,584B vs 32,754B。截图早于现 app/index，不能证现貌。
- 2026-12-27 新拍记录（prototypes-20261227/screenshot-20261227.md）：本地 Chromium 1440x900 实拍，判定不过——左侧多面板重叠遮字、顶部按钮两行拥挤、天气 `--°` 占位、左下 ERP/矩阵被压。verify 93/93 本地过、未部署。
- 截图工具在位：`scripts/ux-harness/screenshots.ts`、`shot.ts`；全息核 `src/lib/cockpit-hologram-brain-core.ts` 6,802B + `public/js/cockpit-hologram-brain.js` 8,209B。
- 门面六缺口全 open（facade-gaps 登记）：hologram-insufficient/brain-occluded 两 blocker（owner 指挥官），mixed-language/five-centers-absent/example-numbers major + dense-small-text minor（owner 六弟）。缺口未清前截图只作偏差证据，不作验收图。

## 双协议欠核具名
- 已落：`src/lib/cockpit-model-key-core.ts` + 测试（主仓 f8dc8420d，+67/−0，vitest 3/3）：一 Key 框自动识别 sk-ant- Claude 原生 vs OpenAI 兼容，中英 placeholder，Key 不记日志不全显、只掩码末4位+协议。
- 欠1 UI接线：核未接 Jarvis 设置面一 Key 框，截图里无此框可证。
- 欠2 真调用未验：无真 Key 实测两协议请求/错误面，凭证保留域，不自测冒充。
- 欠3 本地 sb434 落后远端，本地无 model-key 件（远端树核在位）；统一 UI 轮接线后重拍。
- 欠4 部署回读：全未部署，生产面无截图可拍。

## 重拍前置（谁动）
1. 修默认面板互斥/收起 + 顶部按钮收纳（唯一操作人，六弟面）。
2. 双协议核接设置面一 Key 框（统一 UI 轮）。
3. 本地 Chromium 1440x900 + 手机宽各一拍，evidence.json 随新图重生对版（字节/sha 全对）。
4. 主席验收才销账；掌舵人不用动手。

## 卡点
- 本件落 mesh/design 推仓被执行风险检查拦（git fetch 结果触发，禁在该仓跑 git 命令），本地件先行，待主席确认放行后 plumbing 推仓回读。不冒充已推仓。
