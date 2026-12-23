# S6真功能交付：驾驶舱管理员全景·六线状态卡汇总（2026-12-22）

待指挥官验收，不自销账。本地样机，未部署、未接gw总线。

## 真功能
- 开关账事件 -> S1-S6+主席七张状态卡：刚交付(<120秒)/在跑(<600秒)/久未动/空槽，末件、距上次秒数、近1小时交付数、验证数、证据路径。
- 管理员专属：服务端角色 serverRole=admin 才放行，客户端自报 role 不认。
- 凭证/原始字段（token/password/secret/credential/raw/content/email/phone/account）整条拒；无ts/无slot旧格式行如实计 rejectedLines 不垫绿；渲染全转义防XSS。
- 界面节：粘贴开关账JSONL点按钮汇总，localStorage留痕刷新恢复。
- CLI直读真开关账出全景JSON。

## 实测
- verify 两遍+记账后回读：23 pass / 0 fail。
- 真账本实跑：六线 fresh 6/6、近1小时交付253、allSixAlive=true（报告时重数）；badLines 0、rejectedLines 1245（旧格式无ts/无slot）。
- 守卫：追加前以脚本文件误传html致 script-syntax 拒（用法错误如实登记），节id本身无重复、追加后本节1处、casp-* id各1处；深查重复元素id 0（并行线 dcr-out 瞬时重复已自修）、坏锚点0、section平衡。改前快照 /tmp/s6-panorama-bak/。

## 实物
- cockpit-admin-sixline-panorama-core.mjs
- cockpit-admin-sixline-panorama-section.html（已追加进驾驶舱1处）
- verify-cockpit-admin-sixline-panorama.mjs

## 边界
productionReady=false、selfClosed=false；未部署、未接总线、截图未做（装机须批准）；状态阈值120/600秒为提案口径。
待指挥官裁：全景口径与阈值定版、接gw总线实时账本时点、管理员服务端鉴权接线。
