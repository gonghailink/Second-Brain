# S3 采集解锁集预备更新证据（停刷模板，待指挥官验收，不自销账）

补的缺口：解锁集原件只回链零后悔原件 prepBuilt，未回链零后悔更新的注入序/可注入面与晨包现状。本件回链三源逐项对版，错位报错；原件不改不删。

## 实算
- 解锁集不变：首抓闸 P2+P5+P4、验收再加 P7，现状全 pending、无 rulingLetterId，missing 3/4。
- 逐项依赖预备：P2←W1/W6、P5←W2、P4←W2、P7←W5。
- W1-W6 干跑建成 6/6、executed=false、networkRequests=0；可注入仅 W3/W4（无依赖），W1/W2/W5/W6 挡于待裁；注入序 W6->W1->W2->W3->W4->W5。
- 合成全 ruled 只解锁入口，captureAllowed 恒 false（解锁≠放行，首抓须另有裁定信）。
- 晨包 21 组 64 件缺失 0，待裁指挥官 9 + James 1。

## 实物（comms-methods/）
- 核心 sansuo-unlock-set-prep-detail-update-core.mjs 5,900B sha256 e72b3c71：回链+逐闸评估+校验器拒 16 类（自代裁/首抓/付费/生产/已执行/网络/三锁冒称/解锁集缩水/状态冒称/无裁定信字段/无裁注入/预备冒称已执行/注入序错/闸冒称解锁/解锁当放行/源缺失）。
- 生成器 sansuo-unlock-set-prep-detail-update-plan.mjs 840B sha aa6ef846：实读三源推导，只读源件。
- 方案件 sansuo-unlock-set-prep-detail-update-2026-12-22.json 6,624B sha 510dce83（核心实跑生成）。
- 验证 verify-sansuo-unlock-set-prep-detail-update.mjs 3,488B sha a2d4bb0a：实跑两遍 30 pass / 0 fail；回归解锁集原件 30/0、零后悔更新 30/0 未破。

## 边界照实
ruling=null、executed=false、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。

待指挥官裁：P2/P5/P4 先裁确认与逐项字段定版（P7 在 E7 前）、注入序与可注入面确认、部分裁定登记落点与过期天数、prereq 过期登记刷新口径；付费/商用停报 James。
