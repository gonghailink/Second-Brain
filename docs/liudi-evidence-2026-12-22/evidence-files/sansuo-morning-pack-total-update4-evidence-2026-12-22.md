# S3 采集晨包更新总汇总证据 update4（2026-12-22，停刷模板，待指挥官验收，不自销账）

更新内容：总汇总从 17 组 51 件扩到 18 组 54 件实物、缺失 0，并入上版后新交付 G18 采集关键路径方案细化（首抓关键链 P5→P4→E1→E2→E3、最小解锁集 P2+P5+P4、验收加 P7、浮动 6 项、验证 22/0）。下一步顺序首两项同步最小解锁集先裁；待裁清单保持指挥官 9+James 1 不变（批次序件实读 decisions 顺序对齐，新增项会错位，如实不加）。

## 实物（comms-methods/）
- 生成器 sansuo-morning-pack-total-core.mjs 10,674B sha256 前缀 09315793：实查存在/字节/哈希推导，重跑即更新；改前快照留 /tmp/s3-morning-bak2/。
- 总汇总 sansuo-morning-pack-total-2026-12-22.md 7,394B sha 149526c7 + JSON 19,665B sha 62eab76b，核心实跑生成、回读对版（18组54件缺失0）。
- 验证 verify-sansuo-morning-pack-total.mjs 2,028B sha a3049bf1：实跑两遍 17 pass / 0 fail（组数17→18、件数51→54、新增G18存在检查）；回归关键路径 22/0、批次序 23/0 未破。

## 现状照实
完整三锁 0/17、本地登记 0/83、首抓未行、captureAllowed=false、paid=false、productionReady=false；WDI/Eurostat 半锁待试点裁，OECD 许可硬闸整源排除。不首抓、不付费、不部署。

待指挥官裁：批次序三选项+最小解锁集P2/P5/P4先裁确认（先裁）、83源真表、试点档+经济体集+年份窗+唯一操作人、OECD许可路由、版本钉定版、落存档位保留、十七类归属、验收包字段与销账口径、parsed保留档与删除双人层级、配额四维分母与硬停口径、P7在E7前裁齐与工期实测口径；付费/商用停报 James。
