# S3 采集源登记台证据（2026-12-22，改向停预备循环，待指挥官验收，不自销账）

真功能：读83源登记骨架，逐源校验17登记字段、由实字段推导三锁显示状态（不信自报lockStatus）、
拒非法登记。登记台HTML可筛选状态。不首抓、不付费、不部署。

实算：槽83/已命名3（WDI/OECD/Eurostat）/空槽80/已登记0/83/半锁3/三腿齐0/
完整三锁0/17（十七类口径不变）/许可挡首抓81（80空槽+OECD）/错误行0/警告行3（试点category17待归属）。
captureAllowed恒false：登记台永不放行首抓，放行须指挥官裁定逐源注入。

校验器拒收实测：半锁冒充全锁、无十七类冒充已登记、许可未核却解除挡首抓、
首抓无证据包、付费源、坏槽号、缺字段、重复槽/重复源ID；合成三腿真齐只到
three-legs-present-awaiting-ruling仍不放行。

实物（comms-methods/）：
- sansuo-source-registry-desk-core.mjs 9499B sha256 0f7729c3
- sansuo-source-registry-desk-2026-12-22.json 48259B sha d0594ac4（核心实跑生成）
- sansuo-source-registry-desk-2026-12-22.html 24743B sha bc56785c（83行+状态筛选）
- verify-sansuo-source-registry-desk.mjs 3474B sha 386cd190：两遍 23 pass / 0 fail

边界：ruling=null executed=false captureAllowed=false firstCaptureDone=false paid=false
productionReady=false selfClosed=false networkRequests=0。
待指挥官裁：83源真表下发逐源填、十七类归属、登记台字段/显示口径确认、试点首抓裁定；付费停报James。
