# 驾驶舱五中心 host 接线本地施工核查（2026-12-29，S1真活）

判定：待补——埋宿主静默失效缺口已补+测试亲跑绿，host 形①/②仍待指挥官裁，未推仓未部署，facade_ready=false、sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118。待主席验收，不自销账。

## 亲读与缺口

- host 判定核 `push-stage-s2-five-centers-host/src/lib/cockpit-five-centers-host-core.ts`（10,421B）：形①移宿主/形②自建 nav 二选一未裁，形②被埋宿主击败已具名 blocker，纯核零 IO。
- 显面件 `push-stage-s3-five-centers-display/public/js/cockpit-five-centers-display.js`：`ensureHost` 复用既存宿主、只清自身藏、祖先不动——但复用埋面板宿主时仍回 `ok=true/state=visible`，且旧测试第 2 例把该静默失效编码为 present-ok。这是运行时真缺口：选形②且远端有埋宿主，首屏无五中心却报可见。

## 补缺口（本地 stage，未部署）

- 显面件新增 `ancestorHidden(host)`：沿 parentNode 查祖先 `hidden` 属性或 inline `display:none`；祖先不动（面板互斥归 layout 件）。
- 既存宿主祖先藏时：`data-five-centers-state=buried-host`，回 `ok=false, reason=preexisting-buried-host`，硬闸回显不变；不擅自移宿主（形①未裁不冒充授权）、不双建同 id nav。
- 显面件现 5,964B md5 d86dd480；测试件 6,855B md5 63dc929f（旧 4,937B/6,074B 作废，推仓只推新版，远端重对齐勿整件覆盖 index.html）。

## 验证亲跑

- `node scripts/test-five-centers-display.mjs`：**13/13 绿**（含 buried-host-named、ancestor-untouched、facade-own-hidden-ok、core-missing 诚实空态；real-core 在 stage 内 SKIP，仓内布局才跑）。
- host 核临时落 sb434 vitest：**7/7 绿**，临时副本已删无残留；未跑全量 tsc 不冒充全绿。
- 本地 sb434 滞后树 public/ 对 five-centers-nav 无命中，远端宿主实况仍未亲核，不冒充。

## 卡点

指挥官裁形①/②+远端宿主快照喂 host 核复跑；推显面三件（新版）+host 核两件远端重对齐，index.html 只加一行 script（core→display 序）；白天 12:00–20:00 指挥官部署回读 1440×900/390×844 截图，主席签字才销 five-centers-absent 缺口。
