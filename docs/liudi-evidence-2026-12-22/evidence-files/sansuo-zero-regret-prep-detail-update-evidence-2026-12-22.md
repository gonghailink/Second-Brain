# S3 采集零后悔预备方案细化更新（停刷模板，待指挥官验收，不自销账）
- 更新两处真缺口（原 W1-W6 干跑件不改不删）：①prereq 新鲜度实查——已存原件登记中解锁集件已过期（登记 7068B vs 现 7495B，解锁集更新所致），其余 3 件新鲜；过期如实登记、本件刷新登记为准。首版误用现算 prereq 恒新鲜，自查抓到改已存登记比对后检出。②W1-W6 逐件挂解锁依赖/注入字段/部分裁定解锁面：W1/W6←P2、W2←P5+P4、W5←P7、W3/W4 无依赖；注入序 W6→W1→W2→W3→W4→W5，现状可注入仅 W3/W4，W6/W1/W2/W5 挡于待裁；无 rulingLetterId 恒不算 ruled，部分裁定只解锁覆盖面，合成全裁也只开注入、captureAllowed 恒 false（注入≠放行）。
- 实物：sansuo-zero-regret-prep-detail-update-core.mjs 6417B sha 346f03c7；生成器 sansuo-zero-regret-prep-detail-update-plan.mjs 613B sha 598a2341；方案件 sansuo-zero-regret-prep-detail-update-2026-12-22.json 7268B sha 123c2d45（核心实跑生成）；verify-sansuo-zero-regret-prep-detail-update.mjs 3366B sha 6c361c8c。
- 验证：实跑两遍 30 pass/0 fail（含校验器拒 12 类：自代裁/开首抓/付费/冒称生产/冒称已执行/干跑发网络/过期哈希冒充新鲜/无裁定信注入/部分冒充全解锁/可注入冒充可首抓/裁前点名/三锁冒称）；回归零后悔原件 27/0、解锁集 30/0 未破。晨包口径同步 20 组 60 件缺失 0、待裁指挥官 9+James 1。
- 边界：ruling=null executed=false captureAllowed=false paid=false productionReady=false networkRequests=0 完整三锁0/17 登记0/83，不首抓不付费不部署。
- 待指挥官裁：W1-W6 干跑件逐件验收与开工确认、裁定值注入时点与注入序确认、prereq 过期登记刷新口径、部分裁定注入面登记落点；付费/商用停报 James。
