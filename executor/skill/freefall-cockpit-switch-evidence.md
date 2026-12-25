# freefall 驾驶舱开关格真样本证据
判定：过（本地真样本六标准全过，非定版、未注入冻结驾驶舱、未接 gw 生产）。
承接：EVAL.md 施工图第5步；trial-dryrun 15/15；bus-adapter 29/29；pairing-package 31/31。模块化导入同制：开关模块注册进总线，非整包吞。
实物：cockpit_switch.py 5679B sha256 0812a56d9d91ae99cd36e99de05c3e2ce0a710d5bcb3cd8c63190cf45f6454f8；probe.py 4449B；results.json 1754B；verify_readback.py 1068B；propose.md 1393B（判定跑前写死）。
实数：probe 25/25 WIN，独立读回 10/10 ALL PASS（复跑幂等）。
覆盖：默认关+guide、超档锁定可见（free background/drive 🔒）、驾驶舱无配对入口、关时派发拒而 stop 恒可达、他人/管理员不能代开不能撤销他人设备、档位天花板封顶（free dry-run/entry background/medium drive 须 opt-in、无 opt-in 封 background、降档封顶保留 desired）、管理员超集同路（自有账号 drive 通、管理面只计数无帧无凭证、非管理员拒）、个人中心指纹管理、HTML 状态真渲染（开关/模式锁/stop/管理员徽标，无帧图无凭证字段，配对归个人中心明示）、与 bus-adapter 真链（关拒零发送、开 guide 观察通且帧剥离、撤销后拒、撤销后 stop 仍达）。
诚实边界：本地合同面+独立 HTML 片段，未注入冻结驾驶舱（注入方式待主席裁）、未装 freefall、未连用户机、未接 gw 生产总线、未碰凭证、无真屏幕帧；真疗效须端侧自装+两席互验盲测安全闸后定版。price=null sellable=0 真数未翻 未部署；开放时点/收费档位掌舵人保留域。
入仓建议 executor/skill/freefall-cockpit-switch-evidence.md（主席亲推）。
