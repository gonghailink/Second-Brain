# S3 采集晨包更新总汇总证据 update5（2026-12-22，停刷模板，待指挥官验收，不自销账）

更新内容：总汇总从 18 组 54 件扩到 19 组 57 件实物、缺失 0，并入上版后新交付 G19 采集解锁集预备方案细化（解锁四项 P2/P5/P4 首抓闸+P7 验收闸逐项裁定字段含 rulingLetterId、部分裁定只解锁覆盖面、裁前预备 6 件逐件注入点/验收闸/停报、状态机未裁恒挡、解锁≠放行 captureAllowed 恒 false、过期重确认 30 天提案，验证 26/0）。下一步顺序首两项同步解锁集逐项字段定版与三项带裁定信 id 全 ruled 才解锁；待裁清单保持指挥官 9+James 1 不变（批次序件实读 decisions 顺序对齐，新增项会错位，如实不加）。

## 实物（comms-methods/）
- 生成器 sansuo-morning-pack-total-core.mjs 11,205B sha256 前缀 d14f3e8a：实查存在/字节/哈希推导，重跑即更新；改前快照留 /tmp/s3-morning-bak3/。
- 总汇总 sansuo-morning-pack-total-2026-12-22.md 7,902B sha ace93252 + JSON 20,829B sha 3a1707d1，核心实跑生成、回读对版（19组57件缺失0）。
- 验证 verify-sansuo-morning-pack-total.mjs 2,123B sha 04863fe3：实跑两遍 18 pass / 0 fail（组数18→19、件数54→57、新增G19存在检查）；回归解锁集预备 26/0、关键路径 22/0、批次序 23/0 未破。

## 现状照实
完整三锁 0/17、本地登记 0/83、首抓未行、captureAllowed=false、paid=false、productionReady=false；WDI/Eurostat 半锁待试点裁，OECD 许可硬闸整源排除。不首抓、不付费、不部署。

待指挥官裁：批次序三选项+最小解锁集P2/P5/P4先裁确认+解锁集逐项字段定版（先裁）、83源真表、试点档+经济体集+年份窗+唯一操作人、OECD许可路由、版本钉定版、落存档位保留、十七类归属、验收包字段与销账口径、parsed保留档与删除双人层级、配额四维分母与硬停口径、P7在E7前裁齐、裁定过期重确认天数、裁前预备6件开工确认；付费/商用停报 James。
