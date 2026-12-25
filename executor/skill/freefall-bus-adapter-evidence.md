# freefall 总线适配器真样本证据
判定：过（本地真样本六标准全过，非定版、非装机、非接gw生产）。
承接：EVAL.md施工图第2步；trial-dryrun 15/15（九工具源码实证）。
实物：adapter.py 10586B sha256 29f0742087079519e6448269f616dd6319838ec3a13b82e24fc8e81aa9ca88b3；probe.py 7589B；results.json 6054B；verify_readback.py 1612B；propose.md 1230B（判定跑前写死）。
实数：probe 29/29 ALL PASS，独立读回 11/11 ALL PASS（复跑幂等）。
覆盖：九工具注册表+未知拒绝；权限圈（团队/他人无主人授权拒绝、授权scope限、过期拒绝、撤销拒绝）；会员开关档位天花板（free拒background、entry放、medium drive须端侧opt-in）；安全闸（发送须主人确认、支付关确认仍永远问、非主人确认不算）；载荷卫生（凭证字段递归拒、帧字段拒入总线、observe/status回收剥帧只留frame_present）；幂等（同键同载荷不重发、异载荷冲突）；stop永远可达；set_mode只idle；审计哈希链验真+typed只记长度类别。
诚实边界：本地合同面模拟传输，未装freefall、未连用户机、未接gw生产总线、未碰凭证、无真屏幕帧；真疗效须端侧自装配对+两席互验盲测安全闸后定版。price=null sellable=0 真数未翻 未部署。
入仓建议 executor/skill/freefall-bus-adapter-evidence.md（主席亲推）。
