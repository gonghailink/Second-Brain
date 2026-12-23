# S6 驾驶舱实时状态灯真功能证据 2026-12-22
待指挥官验收，不自销账。本地样机未部署未接gw总线，productionReady=false。
- 核心 cockpit-realtime-status-light-core.mjs 1963B sha256 92d44063：解析开关账JSONL，六线灯绿<120秒/黄<600秒/红久未动/灰空槽，近1小时交付数，凭证字段拒收，渲染转义。
- 界面节 cockpit-realtime-status-light-section.html 1501B sha df27fb4f 已入驾驶舱1处：粘贴账本刷新+30秒自动刷新开关+localStorage。
- 验证 verify-cockpit-realtime-status-light.mjs 三遍 11 pass/0 fail；真账本实跑绿5黄1 allAlive=true（报告时重数）。
- 守卫 chair-pre-append-guard pass；深查驾驶舱5103624B（并行增长）重复元素id0坏锚点0。改前快照/tmp/s6-light-bak/。
待指挥官裁：灯阈值120/600定版、接gw总线实时账本时点。
