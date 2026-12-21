# S3 采集数据版本钉登记台证据（2026-12-22）

真功能交付，停预备循环，待指挥官验收，不自销账。不首抓、不付费、不部署。

## 做成的工具
- 核心 `sansuo-version-pin-desk-core.mjs` 7,884B sha256 `e73dd674`：承版本钉方案 16 字段与三源口径。
  - 录入校验 `validateEntry`：必填字段、queryHash/rawSha256 64位小写hex、行数上限200/源、captureTs 不超前、supersedes 格式、status 只许 pinned-proposal；pinId 由字段推导不信自报；凭证/裁定类字段整条拒收；OECD 许可未核整源拒钉；无版本戳停报不垫数。
  - 登记闸 `registerPin`：同 pinId 同字段幂等、异字段冲突停闸报指挥官；supersedes 链断拒；同源同查询新钉未挂链拒（漂移必须挂链）；旧钉只读永不覆盖。
  - 差异对比 `diffPins`：16 字段逐项对比 + 判定 reproduced / version-drift / different-query，漂移查 supersedes 链是否挂上。
  - CLI：无参出台账；`--check entry.json` 只校验不写；`--diff a.json b.json` 差异对比。
- 台账 `sansuo-version-pin-desk-2026-12-22.json` 545B sha `a21f15e1` + MD 443B，核心实跑生成回读对版。
- 验证 `verify-sansuo-version-pin-desk.mjs` 3,750B sha `bbc5925a`：实跑两遍均 **23 pass / 0 fail**（合成钉录入/拒12类/登记幂等冲突/漂移挂链/三判定）；回归版本钉方案 verify 14/0 未破；CLI --check OECD 录入实跑拒收 exit 1。

## 现状真数
- 已登记钉 **0**（WDI 0 / Eurostat 0 / OECD 0）：首抓未行，无真钉可登，合成钉只在验证里不入台账冒充。
- `captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、完整三锁 **0/17**、本地登记 **0/83**、`ruling=null`、`productionReady=false`。
- 登记台永不放行首抓；放行须指挥官裁定逐源注入。

## 待指挥官裁
- 16 字段定版、钉登记表落点与审计节奏、漂移分歧表口径、试点首抓裁定（首钉录入时点）。
- 付费/商用停报 James。
