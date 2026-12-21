# S3 采集指标台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
- 指标登记校验 11 字段白名单：id 格式/中英名/类目 1–17 或 null/单位/频率六档/值类六档/定义指针/分母说明/三腿点名/证据指针。
- 完整性推导不信自报：类目未归属、定义缺、rate/share 缺分母说明、三腿未点名逐项列 gaps；齐只到 `ready-for-lock-check`，不等于三锁齐、不等于可首抓。
- 硬闸：同源冒充多腿整条拒（三源须独立点名）；ruling/captureAllowed/paid/registered/lockStatus/complete/ready/凭证类字段嵌套也拒；登记闸同 id 同字段幂等、异字段冲突停闸、同名重复拒。
- 十七类覆盖实算；CLI 无参生成台账、`--check` 只校验不写（坏样例实跑拒收 exit 1）。

## 现状真数
- 种子只登记已实查试点指标 2 件：gdp-current-usd（三腿点名 1/3，缺 independent/denominator）、unemployment-rate（2/3，缺 denominator）；两件类目均未归属。
- 定义齐待锁检 0，不完整 2，十七类覆盖 0/17；完整三锁 0/17、登记 0/83 不变，`captureAllowed=false`、`ruling=null`、`productionReady=false`，未首抓未付费未联网未部署。

## 实物（comms-methods/）
- 核心 sansuo-indicator-desk-core.mjs 8,558B sha256 `e9da18ac`
- 台账 sansuo-indicator-desk-2026-12-22.json 1,287B sha `8d3d316f` + .md 903B，核心实跑生成回读对版
- 验证 verify-sansuo-indicator-desk.mjs 2,613B：两遍均 21 pass / 0 fail，记账后回读复跑见开关账

## 待指挥官裁
指标字段与值类口径定版、两试点指标类目归属（尤其失业率无劳动类目）、三腿补点名顺序、真指标批量入台时点与唯一操作人；付费/商用停报 James。
