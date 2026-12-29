# 驾驶舱全息遮挡 CSS 本地施工核查 S1 2026-12-29

判定：待补——亲读全息四洞 stage + 大脑遮挡浮层 stage，两套测试亲跑绿，核查发现浮层 CSS 两真洞已本地修复+数值几何测试补齐；门面 blocker hologram-insufficient / brain-occluded 未清零，`facade_ready=false` 不翻。本地攒批交指挥官统一推，不推仓、不部署。待主席验收，不自销账。

## 亲读与亲跑（原样复验）
- `push-stage-s2-hologram-gap/`：画布 pointer-events:none/aria-hidden、DPR CSS 像素、零尺寸保帧+ResizeObserver、单 RAF+stop 全摘。`node --check` 绿，stub 测试亲跑 **8/8 PASS**。
- `push-stage-s2-brain-occluded/`：打开面板脱网格流成有界浮层。原静态测试亲跑 13/13，但字符串断言咬不住偏移几何——下两洞即其漏网。

## 核查发现两真洞（已修）
1. **手机底 sheet 盖中央**：原 `max-height:44dvh` + `bottom:132px`，sheet 上缘 = 0.56h−132px。390×844 上上缘在 40% 高度处，中央大脑（50%）被盖，与件内「上缘 56% 以下」口径不符。修：`max-height:max(0px,calc(44dvh - 132px - env(safe-area-inset-bottom)))`，上缘恰 56%。
2. **桌面 sheet 宽用 vw 非面宽**：原 `width:min(420px,38vw)`，control-room 窄于视口时 38vw 超面宽 38%（房宽 800/视口 1024 时左缘 49.9%，压中央）。修：`width:min(420px,38%)` 按包含块百分比，左缘 ≥62% 面宽。
- 附带亲核：滞后树 sb434 按钮 z 后段规则 70（行 5511/5525），sheet z65 在其下成立；control-room 在 data-first-screen 下 position:relative，absolute 锚点成立。sheet bottom 132px 与按钮行纵向重叠、内容末段可能被按钮压住——z65 在下可滚动露出，具名不改（改小 bottom 反升上缘盖中央）。

## 修复件与测试
- `push-stage-s2-brain-occluded/public/css/main.css.append.css` 2,213B md5 `7fd4d86c…`（原 1,876B `208717ef…`，只改宽/高两行+头注释几何口径）。
- `push-stage-s2-brain-occluded/scripts/test-brain-occluded.mjs` 2,855B md5 `8eb0a8b6…`（原 2,235B）：宽/高断言随新形 + 两条数值几何断言（手机 390×844 上缘 ≥56%、桌面房宽 800 左缘 >50%）。亲跑 **15/15 PASS**；同一测试对旧形 CSS 亲跑 exit1 红 13/15（宽/高两断言红），证明咬得住。

## 清零仍欠（谁动）
1. 指挥官定版：压缩 vs 浮层（本件浮层形，裁压缩则追加件整件作废）、环画布叠序、全息面最终形态。
2. 指挥官推仓（本件+全息四洞+面板互斥/按钮收纳）→ 白天 12:00–20:00 Asia/Shanghai 部署+生产回读，推前远端正本重对齐勿整件覆盖。
3. 截图矩阵 6 张重拍验开面板中央大脑不遮，主席验收才销账；本地修复/测试不算清零。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、facade_ready=false、三锁 0/19、真数 0/118。
