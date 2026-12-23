# S3 采集关键路径方案细化证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：待裁批次序只标 P2 为关键路径，未算关键链/浮动项/最小解锁集/裁前可做活，裁定排队无先后依据。

## 实物（comms-methods/）
- 核心 sansuo-critical-path-detail-core.mjs 6,548B sha256 前缀 5388694d：待裁10项+执行步E0-E7建DAG（实读批次序/执行序件核对错位报错）、祖先集/最长链计算、提案校验器。
- 方案件 sansuo-critical-path-detail-2026-12-22.json 3,198B sha fd434228：核心实跑生成，前置五件实查缺失0。
- 验证 verify-sansuo-critical-path-detail.mjs 1,938B sha bf681ae4：实跑两遍 22 pass / 0 fail。

## 实算结果
- 到首抓E3关键链：P5落存档位→P4版本钉→E1预检→E2干跑→E3首抓（P2试点档支链 P2→E0→E1 短1边，为近关键，延期超1轮即变关键）。
- 到验收E7关键链：上链续 E4落存钉→E5解析→E6分歧→E7验收包。
- 最小解锁集：首抓须裁齐 P2+P5+P4 三项；验收再加 P7 共四项。其余延期不堵 minimal 试点。
- 浮动项6项：P1 83源真表/P3 OECD许可/P6 十七类/P8 保留/P9 配额/J1付费（P3堵OECD入包、J1保留域报James，均不堵WDI/Eurostat试点）。
- 裁前零后悔预备6件：E2查询构造干跑/E4落存骨架/E5解析校验合成实跑/E6分歧模板/E7组包器空包校验/唯一操作人交接清单，只列未执行。
- 工期无实测 durationDays=null 不垫数，只用链长判关键。
- 校验器拒10类：自代裁/开首抓/付费/冒称生产/编造工期/浮动项冒称关键/解锁集缺项/J1混入指挥官解锁/三锁冒称/登记冒称，实测全拒。

## 边界照实
status=pending-commander-ruling、ruling=null、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、完整三锁0/17、本地登记0/83。不首抓、不付费、不部署。

待指挥官裁：最小解锁集P2/P5/P4先裁确认、P7在E7前裁齐、关键链工期实测口径、浮动项延期登记口径、裁前零后悔预备开工确认。
